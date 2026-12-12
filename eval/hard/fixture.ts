// Compile the pinned services unchanged against local infrastructure, not a running broker.
const broker = "com.ph.sintropyengine.broker";
const replacements: Record<string, string> = {
  "jakarta.enterprise.context": "annotation class ApplicationScoped",
  "jakarta.transaction": "annotation class Transactional",
  "jakarta.annotation": "annotation class PostConstruct",
  "io.quarkus.runtime": "annotation class Startup",
  "io.quarkus.scheduler": "annotation class Scheduled(val every:String)",
  "io.opentelemetry.instrumentation.annotations":
    "annotation class WithSpan(val value:String)\nannotation class SpanAttribute(val value:String)",
  "com.fasterxml.jackson.annotation": "annotation class JsonIgnore",
  "com.fasterxml.jackson.databind.annotation":
    "annotation class JsonSerialize(val using:kotlin.reflect.KClass<*>)\nannotation class JsonDeserialize(val using:kotlin.reflect.KClass<*>)",
  "org.jooq": "typealias JSONB = String",
  "io.github.oshai.kotlinlogging": `object KotlinLogging {
    fun logger(config:()->Unit) = this
    fun debug(text:()->String) {}
    fun warn(text:()->String) {}
    fun info(text:()->String) {}
}`,
  [broker + ".shared.utils"]: `class JsonbSerializer
class JsonbDeserializer
object Patterns {
    fun com.ph.sintropyengine.broker.consumption.model.MessagePreStore.routing() = channelName + "|" + routingKey
}`,
  [broker + ".shared.observability"]: `class ObservabilityService {
    var closed = 0
    fun setOpenCircuitsCount(n:Int) {}
    fun recordCircuitClosed(channelName:String,routingKey:String) { closed++ }
}`,
  [broker + ".consumption.service"]: `class DeadLetterQueueService {
    var recoveries = 0
    fun recoverAllForChannelAndRoutingKey(channelName:String,routingKey:String):List<Int> {
        recoveries++
        return listOf(1,2)
    }
}`,
};
export const doubles = Object.fromEntries(
  Object.entries(replacements).map(([pkg, body], i) => [
    `offline/Boundary${i}.kt`,
    `package ${pkg}\n${body}\n`,
  ]),
);
export const tree = "src/main/kotlin/com/ph/sintropyengine/broker/";
export const units = [
  "producer/model/Producer",
  "producer/service/ProducerService",
  "channel/model/Channel",
  "channel/service/ChannelService",
  "consumption/model/Message",
  "consumption/model/ChannelCircuitBreaker",
  "consumption/service/CircuitBreakerService",
  "shared/utils/CommonExtensions",
].map((name) => tree + name + ".kt");
export const build = `#!/bin/bash
set -eu
cd "$(dirname "$0")/.."
out=$(mktemp -d)
trap 'rm -rf "$out"' EXIT
kotlinc -nowarn ${units.join(" ")} offline/*.kt "$@" -d "$out/verification.jar"
kotlin -classpath "$out/verification.jar" ScenarioKt
`;
