package cn.superhuang.superops.kafka.manager.kafka;

import java.nio.ByteBuffer;
import java.nio.charset.CharacterCodingException;
import java.nio.charset.CodingErrorAction;
import java.nio.charset.StandardCharsets;
import java.util.HexFormat;

public final class EncodingSupport {
    private static final int MAX_DISPLAY_BYTES = 1024 * 1024;

    private EncodingSupport() {
    }

    public static EncodedBytes encode(byte[] bytes) {
        if (bytes == null) {
            return new EncodedBytes(null, "NULL", 0);
        }
        byte[] limited = bytes.length > MAX_DISPLAY_BYTES ? copyPrefix(bytes, MAX_DISPLAY_BYTES) : bytes;
        String utf8 = tryUtf8(limited);
        if (utf8 != null && isMostlyPrintable(utf8)) {
            return new EncodedBytes(utf8, bytes.length > MAX_DISPLAY_BYTES ? "UTF8_TRUNCATED" : "UTF8", bytes.length);
        }
        return new EncodedBytes(HexFormat.of().formatHex(limited), bytes.length > MAX_DISPLAY_BYTES ? "HEX_TRUNCATED" : "HEX", bytes.length);
    }

    public static byte[] textBytes(String value) {
        return value == null ? null : value.getBytes(StandardCharsets.UTF_8);
    }

    private static byte[] copyPrefix(byte[] bytes, int length) {
        byte[] copy = new byte[length];
        System.arraycopy(bytes, 0, copy, 0, length);
        return copy;
    }

    private static String tryUtf8(byte[] bytes) {
        try {
            return StandardCharsets.UTF_8.newDecoder()
                    .onMalformedInput(CodingErrorAction.REPORT)
                    .onUnmappableCharacter(CodingErrorAction.REPORT)
                    .decode(ByteBuffer.wrap(bytes))
                    .toString();
        } catch (CharacterCodingException ex) {
            return null;
        }
    }

    private static boolean isMostlyPrintable(String value) {
        if (value.isEmpty()) {
            return true;
        }
        int nonPrintable = 0;
        for (int i = 0; i < value.length(); i++) {
            char ch = value.charAt(i);
            if (Character.isISOControl(ch) && ch != '\n' && ch != '\r' && ch != '\t') {
                nonPrintable++;
            }
        }
        return nonPrintable <= Math.max(2, value.length() / 20);
    }

    public record EncodedBytes(String value, String encoding, int size) {
    }
}

