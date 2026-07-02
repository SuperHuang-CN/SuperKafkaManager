package cn.superhuang.superops.kafka.manager.kafka;

import cn.superhuang.superops.kafka.manager.kafka.dto.MessageRecordDto;
import cn.superhuang.superops.kafka.manager.kafka.dto.MessageSearchRequest;
import cn.superhuang.superops.kafka.manager.kafka.dto.MessageSearchTaskDto;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.apache.kafka.clients.consumer.KafkaConsumer;
import org.apache.kafka.common.TopicPartition;
import org.springframework.stereotype.Service;

@Service
public class MessageSearchService {
    private static final int MAX_RESULTS = 1_000;
    private static final long MAX_SCANNED = 5_000_000;
    private static final long MAX_TIMEOUT_MS = 300_000;

    private final KafkaClientFactory clientFactory;
    private final TopicService topicService;
    private final MessageBrowserService messageBrowserService;
    private final ExecutorService executorService = Executors.newFixedThreadPool(2);
    private final Map<String, SearchTask> tasks = new ConcurrentHashMap<>();

    public MessageSearchService(
            KafkaClientFactory clientFactory,
            TopicService topicService,
            MessageBrowserService messageBrowserService) {
        this.clientFactory = clientFactory;
        this.topicService = topicService;
        this.messageBrowserService = messageBrowserService;
    }

    public MessageSearchTaskDto start(String clusterId, String topic, MessageSearchRequest request) throws Exception {
        String query = request.query() == null ? "" : request.query().trim();
        if (query.isEmpty()) {
            throw new IllegalArgumentException("query is required");
        }
        cleanupOldTasks();
        List<Integer> partitions = resolvePartitions(clusterId, topic, request.partitions());
        SearchTask task = new SearchTask(UUID.randomUUID().toString(), clusterId, topic, query, partitions, request);
        tasks.put(task.id, task);
        executorService.submit(() -> run(task));
        return task.snapshot();
    }

    public MessageSearchTaskDto get(String taskId) {
        SearchTask task = tasks.get(taskId);
        if (task == null) {
            throw new IllegalArgumentException("Unknown search task: " + taskId);
        }
        return task.snapshot();
    }

    public MessageSearchTaskDto cancel(String taskId) {
        SearchTask task = tasks.get(taskId);
        if (task == null) {
            throw new IllegalArgumentException("Unknown search task: " + taskId);
        }
        task.cancelled = true;
        if ("QUEUED".equals(task.status)) {
            task.status = "CANCELLED";
            task.finishedAt = Instant.now();
        }
        return task.snapshot();
    }

    private void run(SearchTask task) {
        task.status = "RUNNING";
        task.startedAt = Instant.now();
        int maxResults = Math.min(Math.max(task.request.maxResults(), 1), MAX_RESULTS);
        long maxScanned = Math.min(Math.max(task.request.maxScanned(), maxResults), MAX_SCANNED);
        long timeoutMs = Math.min(Math.max(task.request.timeoutMs(), 1_000), MAX_TIMEOUT_MS);
        long deadline = System.currentTimeMillis() + timeoutMs;

        try (KafkaConsumer<byte[], byte[]> consumer = clientFactory.consumer(task.clusterId)) {
            for (Integer partition : task.partitions) {
                if (task.cancelled || task.results.size() >= maxResults || task.totalScanned >= maxScanned || System.currentTimeMillis() >= deadline) {
                    break;
                }
                scanPartition(task, consumer, partition, maxResults, maxScanned, deadline);
            }
            task.status = task.cancelled ? "CANCELLED" : "COMPLETED";
        } catch (Exception ex) {
            task.status = "FAILED";
            task.error = ex.getMessage();
        } finally {
            task.finishedAt = Instant.now();
        }
    }

    private void scanPartition(
            SearchTask task,
            KafkaConsumer<byte[], byte[]> consumer,
            int partition,
            int maxResults,
            long maxScanned,
            long deadline) {
        TopicPartition topicPartition = new TopicPartition(task.topic, partition);
        consumer.assign(List.of(topicPartition));
        long beginning = consumer.beginningOffsets(List.of(topicPartition)).get(topicPartition);
        long end = consumer.endOffsets(List.of(topicPartition)).get(topicPartition);
        long startOffset = messageBrowserService.resolveStartOffset(
                consumer,
                topicPartition,
                beginning,
                end,
                task.request.startMode(),
                task.request.offset(),
                task.request.timestamp(),
                maxResults);
        consumer.seek(topicPartition, startOffset);
        long nextOffset = startOffset;

        while (nextOffset < end
                && !task.cancelled
                && task.results.size() < maxResults
                && task.totalScanned < maxScanned
                && System.currentTimeMillis() < deadline) {
            var polled = consumer.poll(Duration.ofMillis(300));
            if (polled.isEmpty()) {
                continue;
            }
            for (var record : polled.records(topicPartition)) {
                nextOffset = record.offset() + 1;
                task.totalScanned++;
                MessageRecordDto dto = messageBrowserService.toDto(task.clusterId, record);
                if (messageBrowserService.matches(dto, task.query.toLowerCase())) {
                    task.results.add(dto);
                    task.totalMatched++;
                    if (task.results.size() >= maxResults) {
                        break;
                    }
                }
                if (task.totalScanned >= maxScanned || System.currentTimeMillis() >= deadline || task.cancelled) {
                    break;
                }
            }
        }
    }

    private List<Integer> resolvePartitions(String clusterId, String topic, List<Integer> requested) throws Exception {
        if (requested != null && !requested.isEmpty()) {
            return requested.stream().distinct().sorted().toList();
        }
        return topicService.getTopic(clusterId, topic).partitions().stream()
                .map(partition -> partition.partition())
                .sorted()
                .toList();
    }

    private void cleanupOldTasks() {
        Instant cutoff = Instant.now().minus(Duration.ofHours(2));
        tasks.entrySet().removeIf(entry -> {
            Instant finished = entry.getValue().finishedAt;
            return finished != null && finished.isBefore(cutoff);
        });
    }

    private static class SearchTask {
        private final String id;
        private final String clusterId;
        private final String topic;
        private final String query;
        private final List<Integer> partitions;
        private final MessageSearchRequest request;
        private final Instant createdAt = Instant.now();
        private final List<MessageRecordDto> results = Collections.synchronizedList(new ArrayList<>());
        private volatile String status = "QUEUED";
        private volatile Instant startedAt;
        private volatile Instant finishedAt;
        private volatile long totalScanned;
        private volatile long totalMatched;
        private volatile String error;
        private volatile boolean cancelled;

        private SearchTask(
                String id,
                String clusterId,
                String topic,
                String query,
                List<Integer> partitions,
                MessageSearchRequest request) {
            this.id = id;
            this.clusterId = clusterId;
            this.topic = topic;
            this.query = query;
            this.partitions = partitions;
            this.request = request;
        }

        private MessageSearchTaskDto snapshot() {
            List<MessageRecordDto> currentResults;
            synchronized (results) {
                currentResults = List.copyOf(results);
            }
            return new MessageSearchTaskDto(
                    id,
                    status,
                    clusterId,
                    topic,
                    query,
                    createdAt,
                    startedAt,
                    finishedAt,
                    totalScanned,
                    totalMatched,
                    error,
                    currentResults);
        }
    }
}
