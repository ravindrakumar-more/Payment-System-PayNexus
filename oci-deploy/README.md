# Deploy PayNexus to an OCI Always Free VM (no Docker)

How to run PayNexus on a small Oracle Cloud VM, such as the **AMD VM.Standard.E2.1.Micro** (1 OCPU, 1 GB RAM).
Docker uses too much memory on a machine this small, so the build and the run happen in different places:

| Where | What runs |
|---|---|
| **Your laptop** | Builds the UI (static Next.js export), copies it into Spring Boot's `static/`, and packages **one jar** |
| **The VM** | Java 25 JRE + PostgreSQL + a systemd service. No Docker, Maven, Node or Mailpit |

The UI and the API are served together from the jar on **port 8080**. The UI calls `/api/v1` and `/gateway/v1` on the
same address, so no CORS or URL settings are needed for the UI itself.

| File | Runs on | Purpose |
|---|---|---|
| `build-jar.sh` | laptop | UI build → copy into `paynexus-api/src/main/resources/static` → `mvnw package` → `dist/paynexus-api.jar` |
| `deploy.sh` | laptop | Uploads the jar, restarts the service, waits for health. `--setup` runs `setup-vm.sh` on the VM first |
| `setup-vm.sh` | VM (root) | One-time setup: swap, Java, PostgreSQL tuned for low memory, secrets, systemd unit, firewall. Safe to run again |
| `env-setup.sh` | VM (root) | Installs **only** the runtime: Java 25 JRE (to run the jar) and PostgreSQL tuned for about 100 MB. `--no-postgres` installs Java only. `setup-vm.sh` calls it |
| `start.sh` / `stop.sh` / `restart.sh` | VM | Control the app. They are copied to `/techravi-apps/` on every deploy |

### Folder layout on the VM

```
/techravi-apps/
├── paynexus-api.jar        ← latest build (UI + API), replaced by every deploy
├── paynexus-api.jar.prev   ← previous build, used by --rollback
├── start.sh  stop.sh  restart.sh
└── env/
    └── paynexus.env        ← all settings and secrets (created on the VM, mode 600, never in git)
```
Java is installed in `/opt/java/jre-25`, and PostgreSQL's data stays where Ubuntu puts it (`/var/lib/postgresql`).

---

## 1. In the OCI console (one time)

1. **Create the instance**
   - Image: **Canonical Ubuntu 24.04** (22.04 also works).
   - Shape: **VM.Standard.E2.1.Micro** (Always Free, AMD). Ampere A1 (ARM) also works: the script picks the matching Java build.
   - Networking: a public subnet with **Assign a public IPv4 address** turned on.
   - SSH keys: upload your public key, or download the generated private key (for example `~/.ssh/oci_paynexus.key`, then `chmod 600` it).
2. **Open port 8080**: Networking → Virtual Cloud Networks → your VCN → Subnet → **Security List** → *Add Ingress Rules*:

   | Source CIDR | IP Protocol | Destination Port |
   |---|---|---|
   | `0.0.0.0/0` | TCP | `8080` |

   Port 22 (SSH) is already open by default. If you later put HTTPS in front (see §6), also open **80** and **443**.
3. **Create the two folders on the VM** with your admin user. The scripts only copy files into them and never
   create them or change their owner or permissions:
   ```bash
   sudo mkdir -p /techravi-apps/env
   ```
   Creating them as root (`root@<vm>` prompt, or with `sudo`) is fine. Mode 755 is the default and is what's needed.
   The app runs as the **owner of `/techravi-apps`**. If root owns the folder, the app runs as a dedicated `paynexus`
   system user instead (never as root). That user then needs permission to enter the folder.
4. Write down the instance's **Public IP address** (Instance details page). The examples below use `<VM_IP>`.

> Ubuntu images on OCI also block ports with **iptables inside the VM**. `setup-vm.sh` opens 8080 there, so
> you don't need to do it yourself. Both the Security List rule and the iptables rule are needed.

### Running PostgreSQL on the same VM
Yes, both fit on the 1 GB machine together:

| Process | RAM |
|---|---|
| PostgreSQL (tuned by `env-setup.sh`) | ~80–120 MB |
| Java (`-Xmx320m` plus non-heap) | ~450–500 MB |
| Ubuntu | ~150 MB |
| Swap (2 GB, added by `setup-vm.sh`) | safety net for memory spikes |

PostgreSQL listens on **localhost only**, so you don't need to open port 5432 in OCI.

### Installing only the runtime by hand
If you want to set up the VM yourself step by step, copy `env-setup.sh` to the VM and run:
```bash
sudo bash env-setup.sh                # Java 25 JRE + PostgreSQL
sudo bash env-setup.sh --no-postgres  # Java only (the database is elsewhere)
java -version                         # linked into /usr/local/bin/java
```

## 2. On your laptop (one time)

> **SSH user:** run `deploy.sh` with `ubuntu@<VM_IP>` (`opc@` on Oracle Linux), not `root@`. OCI blocks direct
> root SSH login by default. On the VM, `sudo su` to root works as usual, and all scripts work when run as root.

You need Node 20+ and npm. Java 25 is optional because `mvnw` downloads Maven, but you do need a JDK 25 on your `PATH`.

```bash
ssh -i ~/.ssh/oci_paynexus.key ubuntu@<VM_IP> 'echo ok'   # check that SSH works
```

## 3. First deployment

```bash
./oci-deploy/build-jar.sh
./oci-deploy/deploy.sh ubuntu@<VM_IP> -i ~/.ssh/oci_paynexus.key --setup
```

`--setup` does the following on the VM:
- Adds a 2 GB swap file and sets `swappiness=10`.
- Installs Temurin **Java 25 JRE** into `/opt/java/jre-25`.
- Installs **PostgreSQL**, limits it to about 100 MB (`shared_buffers=64MB`, `max_connections=20`, localhost only), and creates the `paynexus` database and user.
- Checks that your `/techravi-apps` and `/techravi-apps/env` folders exist, and generates `/techravi-apps/env/paynexus.env` with **random secrets** (DB password, JWT secret, AES key, admin password), only if that file does not exist yet.
- Installs the `paynexus` systemd service (JVM heap capped at 320 MB), opens 8080 in iptables, and turns off `snapd` to free memory.

**When the setup finishes, it prints the admin password once.** Save it right away.

Then open **`http://<VM_IP>:8080`** and log in as `admin@paynexus.com`. The first start takes 1–3 minutes on this CPU because the Flyway migrations run.

## 4. Things you may want to change on the VM

All settings are in **`/techravi-apps/env/paynexus.env`**. Edit it with `sudo nano /techravi-apps/env/paynexus.env`, then run `/techravi-apps/restart.sh`.

| Setting | Default from setup | When to change it |
|---|---|---|
| `PAYNEXUS_UI_BASE_URL`, `PAYNEXUS_CORS_ALLOWED_ORIGINS` | `http://<VM_IP>:8080` | When you add a domain or HTTPS. Use the URL people actually open, since it is used in email links |
| `PAYNEXUS_MAIL_ENABLED` | `false` (emails are only **logged**; read the verification links with `journalctl -u paynexus`) | Set it to `true` and add `MAIL_HOST`, `MAIL_PORT`, `MAIL_USERNAME`, `MAIL_PASSWORD` to send real email (Gmail app password, Brevo, OCI Email Delivery, …) |
| `PAYNEXUS_BOOTSTRAP_ADMIN_EMAIL` | `admin@paynexus.com` | Before the first start, if you want a different admin email |
| `SPRING_PROFILES_ACTIVE` | `prod` (no demo data, Swagger off) | For a demo with sample users, remove this line and add `PAYNEXUS_SEED_DEMO_DATA=true` and `PAYNEXUS_SEED_DEMO_PASSWORD=<pwd>`. Set `PAYNEXUS_SWAGGER_ENABLED=true` to turn on `/swagger-ui.html` |
| `JAVA_OPTS` | `-Xmx320m …` (sized for 1 GB) | Raise `-Xmx` on a bigger shape (for example `-Xmx2g` on an A1 with 6 GB+) |

**Back up `PAYNEXUS_ENCRYPTION_KEY`** somewhere safe, such as a password manager. If you lose it, stored card numbers and
merchant webhook secrets can't be decrypted. Never commit this file or copy it into the repo.

To show the login-page demo hint, build with `UI_DEMO_PASSWORD=<pwd> ./oci-deploy/build-jar.sh`. It must match `PAYNEXUS_SEED_DEMO_PASSWORD`.

## 5. Everyday use

```bash
# Deploy a new version into /techravi-apps (keeps the previous jar for rollback)
./oci-deploy/build-jar.sh
./oci-deploy/deploy.sh ubuntu@<VM_IP> -i ~/.ssh/oci_paynexus.key

# Roll back to the previous jar (Flyway migrations that already ran are NOT undone)
./oci-deploy/deploy.sh ubuntu@<VM_IP> -i ~/.ssh/oci_paynexus.key --rollback
```

On the VM:
```bash
/techravi-apps/start.sh                   # start and wait until it is ready
/techravi-apps/stop.sh                    # stop (it starts again on reboot; `sudo systemctl disable paynexus` prevents that)
/techravi-apps/restart.sh                 # after editing env/paynexus.env or copying in a new jar

sudo systemctl status paynexus            # state
sudo journalctl -u paynexus -f            # live logs (and emails, while mail is turned off)
free -m                                   # memory and swap use
curl -s localhost:8080/actuator/health    # health

# Database backup and restore
sudo -u postgres pg_dump -Fc paynexus > ~/paynexus-$(date +%F).dump
sudo -u postgres pg_restore -d paynexus --clean ~/paynexus-YYYY-MM-DD.dump
```

## 6. Optional: HTTPS with a domain (recommended for anything beyond a quick demo)

1. Point a DNS **A record** (for example `pay.example.com`) to `<VM_IP>`.
2. Open ports **80 and 443** in the Security List, and in iptables on the VM:
   ```bash
   for p in 80 443; do sudo iptables -I INPUT 5 -p tcp --dport $p -j ACCEPT; done
   sudo netfilter-persistent save
   ```
3. Install Caddy (it uses about 20 MB and handles the certificates itself):
   ```bash
   sudo apt install -y caddy
   echo 'pay.example.com {
     reverse_proxy 127.0.0.1:8080
   }' | sudo tee /etc/caddy/Caddyfile
   sudo systemctl reload caddy
   ```
4. In `/techravi-apps/env/paynexus.env`, set `PAYNEXUS_UI_BASE_URL` and `PAYNEXUS_CORS_ALLOWED_ORIGINS` to `https://pay.example.com`, then restart.
   You can then remove the 8080 rule from the Security List so the app is reachable only through HTTPS.

## 7. Troubleshooting

| Symptom | Fix |
|---|---|
| Browser times out on `:8080` | Check the Security List rule (§1.2) and `sudo iptables -L INPUT -n --line-numbers` (8080 ACCEPT must come **before** the REJECT line) |
| `deploy.sh` reports "not healthy" | Check `sudo journalctl -u paynexus -n 200`. A missing secret, a DB login failure or an OOM shows up there |
| Service restarts again and again with `OutOfMemoryError` | Make sure swap is on (`swapon --show`). Lower `-Xmx` to `280m`, or stop other processes |
| Very slow first start | Normal on 1 OCPU, because migrations run and the JIT warms up. `TimeoutStartSec` is 300 s |
| `build-jar.sh` says that `static` already exists | A previous build was interrupted. Delete `paynexus-api/src/main/resources/static` and run it again |
| Login works but links in emails point to localhost | `PAYNEXUS_UI_BASE_URL` is wrong in `/techravi-apps/env/paynexus.env` |
