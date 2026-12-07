package com.paynexus.shared;

import java.security.SecureRandom;

/** Generates prefixed, URL-safe, random identifiers such as {@code usr_k3j2h1g0f9e8d7}. */
public final class Ids {

    private static final SecureRandom RANDOM = new SecureRandom();
    private static final char[] ALPHABET = "abcdefghijklmnopqrstuvwxyz0123456789".toCharArray();

    private Ids() {
    }

    public static String newId(String prefix) {
        return prefix + "_" + random(14);
    }

    public static String random(int length) {
        char[] out = new char[length];
        for (int i = 0; i < length; i++) {
            out[i] = ALPHABET[RANDOM.nextInt(ALPHABET.length)];
        }
        return new String(out);
    }

    /** A long random secret token (e.g. for email verification or API secrets). */
    public static String secret(String prefix) {
        return prefix + "_" + random(32);
    }
}
