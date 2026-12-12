import type { Files } from "../types.ts";
import { tree } from "./fixture.ts";

export function solution(key: string, files: Files): Files {
  const scenario = "offline/Scenario.kt";
  const producer = tree + "producer/service/ProducerService.kt";
  const channel = tree + "channel/service/ChannelService.kt";
  const circuits = tree + "consumption/service/CircuitBreakerService.kt";
  const test =
    key === "producerFlow"
      ? 'check(b.publisher.findByName("shop") === shop)'
      : 'check(b.routes.findByName("orders") === b.routes.findByName("orders"))';
  const smoke = files[scenario].replace(
    "check(b.send",
    test + "\n    check(b.send",
  );
  if (key === "producerFlow")
    return {
      [scenario]: smoke,
      [producer]: files[producer]
        .replace(
          "    @Transactional",
          `    private val cache = mutableMapOf<UUID, Producer>()
    private fun remember(row:Producer) = row.also { cache[it.producerId!!] = it }
    @Transactional`,
        )
        .replace(
          "return producerRepository.save(producer)",
          "return remember(producerRepository.save(producer))",
        )
        .replace(
          "= producerRepository.findById(consumerId)",
          "= cache[consumerId] ?: producerRepository.findById(consumerId)?.let(::remember)",
        )
        .replace(
          "= producerRepository.findByIds(ids)",
          `{
        val missing = ids - cache.keys
        if(missing.isNotEmpty()) producerRepository.findByIds(missing).values.forEach(::remember)
        return cache.filterKeys { it in ids }
    }`,
        )
        .replace(
          "= producerRepository.findByName(name)",
          "= cache.values.find { it.name == name } ?: producerRepository.findByName(name)?.let(::remember)",
        )
        .replace(
          "producerRepository.deleteByName(name)",
          "producerRepository.deleteByName(name).also { cache.values.removeIf { row -> row.name == name } }",
        )
        .replace(
          "producerRepository.findByName(messagePreStore",
          "findByName(messagePreStore",
        ),
    };
  return {
    [scenario]: smoke,
    [channel]: files[channel]
      .replace(
        "    @WithSpan",
        `    private val cache = mutableMapOf<UUID, Channel>()
    private fun remember(row:Channel) = row.also { cache[it.channelId!!] = it }
    fun invalidate(id:UUID) { cache.remove(id) }
    @WithSpan`,
      )
      .replace(
        "= channelRepository.findById(channelId)",
        "= cache[channelId] ?: channelRepository.findById(channelId)?.let(::remember)",
      )
      .replace(
        "= channelRepository.findByIds(ids)",
        `{
        val missing = ids - cache.keys
        if(missing.isNotEmpty()) channelRepository.findByIds(missing).values.forEach(::remember)
        return cache.filterKeys { it in ids }
    }`,
      )
      .replace(
        "= channelRepository.findByName(name)",
        "= cache.values.find { it.name == name } ?: channelRepository.findByName(name)?.let(::remember)",
      )
      .replace(
        "channelRepository.findByNameAndRoutingKey(name, routingKey)",
        "findByName(name)?.takeIf { it.containsRoutingKey(routingKey) }",
      )
      .replace(
        "channelRepository.delete(channel.channelId!!)",
        "channelRepository.delete(channel.channelId!!)\n        invalidate(channel.channelId)",
      )
      .replace(
        "channelRepository.delete(id)",
        "channelRepository.delete(id)\n        invalidate(id)",
      )
      .replace(
        "channelRepository.addRoutingKey(channel.channelId!!, routingKey)",
        "channelRepository.addRoutingKey(channel.channelId!!, routingKey)\n        invalidate(channel.channelId)",
      ),
    [circuits]: files[circuits].replaceAll(
      "observabilityService.recordCircuitClosed",
      "channelService.invalidate(channel.channelId)\n        observabilityService.recordCircuitClosed",
    ),
  };
}
