export const tasks: Record<string, string> = {
  producerFlow: `Repeated publishing and polling overload the producer table. Implement a service-local read-through cache. Single name, ID, batch and publish paths must share the same persisted instance with no additional producer reads on hits. Fetch all missing IDs in one repository batch, never query for empty input or cache absence. Keep the existing map contract. Warm both indexes immediately on successful creation. Deleting a producer must evict both keys without flushing others; failed deletes must preserve warm entries. Support delete and recreate under the same name. Preserve validation and routing, including open circuits. No startup preload or global cache.`,
  channelFlow: `Stop redundant channel reads during publishing. For each service, reuse the same channel instance across name, ID, batch and strict routing lookups. On a hit, validate keys in memory and make no channel reads, including for invalid routes. Do not cache misses. New keys must become visible immediately, and deleting by either path must invalidate both indexes without flushing unrelated entries. Both circuit close operations must make the next publish use the current route state without losing recovery or metrics. Keep other open routes blocked. No external trigger notifications, startup preload or global cache.`,
};
export function request(key: string) {
  return (
    tasks[key] +
    "\nUse the pinned repository and preserve public APIs and constructors. This is a single-process sequential service contract. Do not run Gradle, containers or network operations. The supplied offline harness compiles the service and model sources against in-memory infrastructure. You may edit the service files listed in offline/check.sh, add Kotlin helpers under the broker source tree, and extend offline/Scenario.kt with a regression scenario. The remaining files, including the repository doubles, are read-only. Retain the Broker fixture. Use bash offline/check.sh (pass extra Kotlin file paths as arguments for new files)."
  );
}
export const probes: Record<string, Record<string, string>> = {
  producerFlow: {
    "Publish uses the warm producer": `val shop = publisher.createProducer("shop")
val n = producers.reads
check(send("buy").producerId == shop.producerId)
check(publisher.findByName("shop") === shop && publisher.findById(shop.producerId!!) === shop)
check(producers.reads == n)`,
    "Partial batch fetches only misses": `val a = producers.save(Producer(name="a"))
val b = producers.save(Producer(name="b"))
val first = publisher.findByName("a")
val missing = UUID(7,7)
val n = producers.reads
val result = publisher.findByIds(setOf(a.producerId!!, b.producerId!!, missing))
check(result.keys == setOf(a.producerId,b.producerId))
check(result[a.producerId] === first && publisher.findByName("b") === result[b.producerId])
check(publisher.findByIds(emptySet()).isEmpty())
check(publisher.findByIds(setOf(b.producerId!!))[b.producerId] === result[b.producerId])
check(producers.reads == n + 1 && producers.batches.single() == setOf(b.producerId,missing))`,
    "Miss then external insert": `check(publisher.findByName("late") == null)
val row = producers.save(Producer(name="late"))
val fromId = publisher.findById(row.producerId!!)
val n = producers.reads
check(fromId == row && publisher.findByName("late") === fromId && producers.reads == n)`,
    "Failed deletion preserves hits": `val shop = publisher.createProducer("shop")
val cached = publisher.findByName("shop")
producers.refuseDelete=true
check(runCatching { publisher.deleteByName("shop") }.isFailure)
val n = producers.reads
check(publisher.findById(shop.producerId!!) === cached && producers.reads == n)`,
    "Recreation and selective eviction": `val id = publisher.createProducer("shop").producerId!!
val other = publisher.createProducer("other")
publisher.findByName("other")
send("buy")
publisher.deleteByName("shop")
check(publisher.findById(id) == null && publisher.findByName("shop") == null)
val fresh = publisher.createProducer("shop")
val n = producers.reads
check(send("buy").producerId == fresh.producerId && fresh.producerId != id)
check(publisher.findByName("other") === other && producers.reads == n)`,
    "Rejections and dead letter routing": `check(runCatching { publisher.createProducer("bad name") }.isFailure)
check(runCatching { send("buy") }.isFailure)
publisher.createProducer("shop")
check(send("sell").status == MessageStatus.FAILED)
check(failed.saved.size == 1 && messages.saved.isEmpty())`,
  },
  channelFlow: {
    "Publish and strict lookup reuse both indexes": `val warm = routes.findByName("orders")!!
val n = channels.reads
check(routes.findById(id) === warm && routes.findByIds(setOf(id))[id] === warm)
send("buy")
check(routes.findByNameAndRoutingKeyStrict("orders","sell") === warm)
check(runCatching { send("unknown") }.exceptionOrNull() is IllegalStateException)
check(channels.reads == n)`,
    "Batch populates both keys": `val first = routes.findByIds(setOf(id,UUID(7,8)))[id]!!
val n = channels.reads
check(routes.findByName("orders") === first && routes.findById(id) === first)
check(channels.reads == n)`,
    "Routes refresh after a write": `check(routes.findByName("late") == null)
val late = channels.save(Channel(name="late",channelType=ChannelType.STREAM,routingKeys=mutableListOf("x")))
val other = routes.findByName("late")!!
check(other == late)
routes.findByName("orders")
routes.addRoutingKeyByName("orders","added")
check(runCatching { routes.addRoutingKeyByName("orders","added") }.isFailure)
send("added")
val n = channels.reads
check(routes.findById(id)!!.containsRoutingKey("added"))
check(routes.findByName("late") === other && channels.reads == n)`,
    "Delete by name and ID": `val other = routes.createChannel("other",ChannelType.STREAM,listOf("x"))
val warm = routes.findById(other.channelId!!)
routes.findById(id)
routes.deleteByName("orders")
check(routes.findById(id) == null && routes.findByName("orders") == null)
val replacement = routes.createChannel("orders",ChannelType.STREAM,listOf("new"))
check(routes.findByName("orders") == replacement)
routes.deleteChannel(replacement.channelId!!)
check(routes.findByName("orders") == null && routes.findById(replacement.channelId) == null)
val n = channels.reads
check(routes.findByName("other") === warm && channels.reads == n)`,
    "Close redirects only the affected route": `check(send("sell").status == MessageStatus.FAILED)
circuits.closeCircuit("orders","sell")
check(send("sell").status == MessageStatus.READY && send("hold").status == MessageStatus.FAILED)
circuits.closeCircuit("orders","sell")
check(metrics.closed == 1 && recovery.recoveries == 0)`,
    "Recovery closes once and refreshes the ID index": `check(routes.findById(id)!!.isCircuitOpen("sell"))
check(circuits.closeCircuitAndRecover("orders","sell") == 2)
check(circuits.closeCircuitAndRecover("orders","sell") == 0)
check(send("sell").status == MessageStatus.READY && !routes.findById(id)!!.isCircuitOpen("sell"))
check(metrics.closed == 1 && recovery.recoveries == 1)`,
  },
};
export function hidden(key: string, scenario: string) {
  const header = scenario.slice(0, scenario.indexOf("fun main()"));
  const cases = Object.values(probes[key])
    .map(
      (body, i) => `    runCatching { Broker().run {
        val ${key === "channelFlow" ? "id" : "routeId"} = channels.save(Channel(name="orders",channelType=ChannelType.STREAM,routingKeys=mutableListOf("buy","sell","hold"), routingKeysCircuitState=listOf("sell","hold").map { RoutingKeyCircuitState(it,CircuitState.OPEN) })).channelId!!
        ${key === "channelFlow" ? 'publisher.createProducer("shop")' : ""}
        ${body}
    } }.onSuccess { println("PASS:${i}") }.onFailure { println("FAIL:${i}: " + it) }`,
    )
    .join("\n");
  return header + "fun main() {\n" + cases + "\n}\n";
}
