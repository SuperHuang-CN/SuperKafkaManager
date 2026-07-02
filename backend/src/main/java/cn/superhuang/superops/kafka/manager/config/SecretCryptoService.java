package cn.superhuang.superops.kafka.manager.config;

import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.stereotype.Service;

@Service
public class SecretCryptoService {
    private static final String PREFIX = "ENC(";
    private static final String SUFFIX = ")";
    private static final int IV_BYTES = 12;
    private static final int TAG_BITS = 128;

    public boolean isEncrypted(String value) {
        return value != null && value.startsWith(PREFIX) && value.endsWith(SUFFIX);
    }

    public Map<String, String> encryptSensitiveMap(Map<String, String> values, String secretKey) {
        Map<String, String> encrypted = new LinkedHashMap<>();
        values.forEach((key, value) -> {
            if (value != null && isSensitiveKey(key) && !isEncrypted(value)) {
                encrypted.put(key, encrypt(value, secretKey));
            } else {
                encrypted.put(key, value);
            }
        });
        return encrypted;
    }

    public Map<String, String> decryptMap(Map<String, String> values, String secretKey) {
        Map<String, String> decrypted = new LinkedHashMap<>();
        values.forEach((key, value) -> decrypted.put(key, isEncrypted(value) ? decrypt(value, secretKey) : value));
        return decrypted;
    }

    public Map<String, String> maskSensitiveMap(Map<String, String> values) {
        Map<String, String> masked = new LinkedHashMap<>();
        values.forEach((key, value) -> masked.put(key, isSensitiveKey(key) && value != null && !value.isBlank() ? "********" : value));
        return masked;
    }

    public String encrypt(String plainText, String secretKey) {
        try {
            byte[] iv = new byte[IV_BYTES];
            new SecureRandom().nextBytes(iv);
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE, keySpec(secretKey), new GCMParameterSpec(TAG_BITS, iv));
            byte[] cipherText = cipher.doFinal(plainText.getBytes(StandardCharsets.UTF_8));
            ByteBuffer buffer = ByteBuffer.allocate(iv.length + cipherText.length);
            buffer.put(iv);
            buffer.put(cipherText);
            return PREFIX + Base64.getUrlEncoder().withoutPadding().encodeToString(buffer.array()) + SUFFIX;
        } catch (Exception ex) {
            throw new IllegalStateException("Failed to encrypt secret value", ex);
        }
    }

    public String decrypt(String encryptedValue, String secretKey) {
        try {
            String payload = encryptedValue.substring(PREFIX.length(), encryptedValue.length() - SUFFIX.length());
            byte[] bytes = Base64.getUrlDecoder().decode(payload);
            ByteBuffer buffer = ByteBuffer.wrap(bytes);
            byte[] iv = new byte[IV_BYTES];
            buffer.get(iv);
            byte[] cipherText = new byte[buffer.remaining()];
            buffer.get(cipherText);
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.DECRYPT_MODE, keySpec(secretKey), new GCMParameterSpec(TAG_BITS, iv));
            return new String(cipher.doFinal(cipherText), StandardCharsets.UTF_8);
        } catch (Exception ex) {
            throw new IllegalStateException("Failed to decrypt secret value", ex);
        }
    }

    private SecretKeySpec keySpec(String secretKey) throws Exception {
        byte[] digest = MessageDigest.getInstance("SHA-256")
                .digest(secretKey.getBytes(StandardCharsets.UTF_8));
        return new SecretKeySpec(digest, "AES");
    }

    public boolean isSensitiveKey(String key) {
        String normalized = key == null ? "" : key.toLowerCase(Locale.ROOT);
        return normalized.contains("password")
                || normalized.contains("secret")
                || normalized.contains("token")
                || normalized.contains("credential")
                || normalized.contains("authorization")
                || normalized.contains("jaas.config")
                || normalized.contains("basic.auth.user.info")
                || normalized.contains("basic.auth.userinfo")
                || normalized.contains("sasl.oauthbearer.config");
    }
}
