# Java runtime
/opt/java/jre-25/bin/java -version

# PostgreSQL service and connection readiness
sudo systemctl status postgresql --no-pager
pg_isready -h localhost -p 5432


## To check whether the full setup created the database, user, environment file, and app service:
sudo -u postgres psql -tAc "SELECT rolname FROM pg_roles WHERE rolname='paynexus'"
sudo -u postgres psql -tAc "SELECT datname FROM pg_database WHERE datname='paynexus'"
sudo test -f /techravi-apps/env/paynexus.env && echo "PayNexus env file exists" || echo "PayNexus env file missing"
sudo systemctl status paynexus --no-pager


sudo mkdir -p /techravi-apps/env
sudo chmod 755 /techravi-apps
sudo chmod 700 /techravi-apps/env


deploy.sh --setup installs Java, PostgreSQL, and PayNexus’s systemd configuration on the VM. It connects over SSH and runs setup-vm.sh there. The build-jar.sh step runs on your laptop and builds the app package to upload.
So the process is:
1.
On the VM, create the expected deployment folders: sudo mkdir -p /techravi-apps/env
2.
On your laptop, from the repository root, build and deploy:
./oci-deploy/build-jar.sh
./oci-deploy/deploy.sh ubuntu@<VM_PUBLIC_IP> -i <SSH_KEY_PATH> --setup \
--public-url http://<VM_PUBLIC_IP>:8080
The scripts stay in the repository on your laptop; you don’t need to move the repository to the VM.



./oci-deploy/deploy.sh ubuntu@<VM_PUBLIC_IP> -i <SSH_KEY_PATH> --setup \
--public-url http://<VM_PUBLIC_IP>:8080


./oci-deploy/build-jar.sh 
./oci-deploy/deploy.sh ubuntu@<VM_PUBLIC_IP> -i <SSH_KEY_PATH> --setup --public-url http://<VM_PUBLIC_IP>:8080





1.
Now — push code to GitHub:
git add . && git commit -m "Prepare PayNexus deployment" && git push
2.
Later, when you have the VM’s public IP and SSH key — build the JAR:
./oci-deploy/build-jar.sh
3.
Then prepare the VM folder and deploy with setup enabled:
ssh -i <SSH_KEY_PATH> ubuntu@<VM_PUBLIC_IP> 'sudo mkdir -p /techravi-apps/env' && ./oci-deploy/deploy.sh ubuntu@<VM_PUBLIC_IP> -i <SSH_KEY_PATH> --setup --public-url http://<VM_PUBLIC_IP>:8080
The third command’s --setup installs/configures the VM, then the deploy script uploads the JAR and checks the service.