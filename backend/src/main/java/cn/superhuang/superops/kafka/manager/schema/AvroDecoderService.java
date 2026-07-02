package cn.superhuang.superops.kafka.manager.schema;

import cn.superhuang.superops.kafka.manager.schema.dto.DecodedMessageValue;
import java.io.ByteArrayInputStream;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import org.apache.avro.Schema;
import org.apache.avro.file.DataFileStream;
import org.apache.avro.generic.GenericDatumReader;
import org.apache.avro.generic.GenericRecord;
import org.apache.avro.io.DecoderFactory;
import org.springframework.stereotype.Service;

@Service
public class AvroDecoderService {
    private final SchemaRegistryService schemaRegistryService;

    public AvroDecoderService(SchemaRegistryService schemaRegistryService) {
        this.schemaRegistryService = schemaRegistryService;
    }

    public DecodedMessageValue tryDecode(String clusterId, byte[] value) {
        if (value == null || value.length < 5 || value[0] != 0) {
            return null;
        }
        try {
            int schemaId = ByteBuffer.wrap(value, 1, 4).getInt();
            var schemaDto = schemaRegistryService.schemaById(clusterId, schemaId);
            if ("JSON".equalsIgnoreCase(schemaDto.schemaType()) || "JSON_SCHEMA".equalsIgnoreCase(schemaDto.schemaType())) {
                return new DecodedMessageValue(
                        new String(value, 5, value.length - 5, StandardCharsets.UTF_8),
                        "JSON_SCHEMA_" + schemaId);
            }
            if (!"AVRO".equalsIgnoreCase(schemaDto.schemaType())) {
                return null;
            }
            Schema schema = new Schema.Parser().parse(schemaDto.schema());
            GenericDatumReader<GenericRecord> reader = new GenericDatumReader<>(schema);
            var decoder = DecoderFactory.get().binaryDecoder(value, 5, value.length - 5, null);
            GenericRecord record = reader.read(null, decoder);
            return new DecodedMessageValue(record.toString(), "AVRO_SCHEMA_" + schemaId);
        } catch (Exception ex) {
            return null;
        }
    }
}
