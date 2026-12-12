import type { Behavior } from "./types.ts";
export const features: Record<string, Behavior> = {
  producerCache: {
    contract:
      "Implement the local ProducerCache milestone from cache-plan.md, not the whole rollout. Both read-through lookups must populate both indexes with the same persisted Producer instance. Do not cache missing rows. Support warm-up with put and invalidate both indexes by ID after a write. Use the supplied repository loader functions. Leave metrics, Channel caching, and Quarkus wiring out of scope.",
    testFile: "Scenario.kt",
    command: ["java", "-jar", "scenario.jar"],
    smoke: `import com.ph.sintropyengine.broker.shared.cache.ProducerCache
import com.ph.sintropyengine.broker.producer.model.Producer
import java.util.UUID

fun main() {
    val cache = ProducerCache({ null }, { null })
    check(cache.getByName("missing") == null)
}
`,
    oracle: `import com.ph.sintropyengine.broker.shared.cache.ProducerCache
import com.ph.sintropyengine.broker.producer.model.Producer
import java.util.UUID

fun main() {
    val id = UUID.fromString("00000000-0000-0000-0000-000000000001")
    var row: Producer? = null
    var reads = 0
    val cache = ProducerCache({ name -> reads++; row?.takeIf { it.name == name }?.copy() },
        { key -> reads++; row?.takeIf { it.producerId == key }?.copy() })
    check(cache.getByName("source") == null)
    row = Producer(id, "source")
    val hit = checkNotNull(cache.getByName("source"))
    check(cache.getById(id) === hit && cache.getByName("source") === hit && reads == 2)
    cache.invalidate(id)
    row = null
    check(cache.getByName("source") == null && cache.getById(id) == null)
    val loaded = Producer(id, "restored")
    cache.put(loaded)
    val before = reads
    check(cache.getByName("restored") === loaded && cache.getById(id) === loaded && reads == before)
    cache.invalidate(id)
    row = Producer(id, "restored")
    val reloaded = checkNotNull(cache.getById(id))
    check(cache.getByName("restored") === reloaded && reads == before + 1)
}
`,
    mutations: [
      ["byId[id] ?: loadId(id)", "loadId(id)"],
      ["byName.remove(it.name)", "Unit"],
    ],
    target: "ProducerCache.kt",
    starter: `package com.ph.sintropyengine.broker.shared.cache

import com.ph.sintropyengine.broker.producer.model.Producer
import java.util.UUID

class ProducerCache(private val loadName: (String) -> Producer?, private val loadId: (UUID) -> Producer?) {
    fun getByName(name: String): Producer? = loadName(name)
    fun getById(id: UUID): Producer? = loadId(id)
    fun put(producer: Producer) {}
    fun invalidate(id: UUID) {}
}
`,
    reference: `package com.ph.sintropyengine.broker.shared.cache

import com.ph.sintropyengine.broker.producer.model.Producer
import java.util.UUID

class ProducerCache(private val loadName: (String) -> Producer?, private val loadId: (UUID) -> Producer?) {
    private val byName = mutableMapOf<String, Producer>()
    private val byId = mutableMapOf<UUID, Producer>()
    @Synchronized fun getByName(name: String) = byName[name] ?: loadName(name)?.also(::put)
    @Synchronized fun getById(id: UUID) = byId[id] ?: loadId(id)?.also(::put)
    @Synchronized fun put(producer: Producer) {
        val id = requireNotNull(producer.producerId)
        invalidate(id)
        byName[producer.name]?.producerId?.let(::invalidate)
        byId[id] = producer
        byName[producer.name] = producer
    }
    @Synchronized fun invalidate(id: UUID) {
        byId.remove(id)?.let { byName.remove(it.name) }
    }
}
`,
    build: [
      "kotlinc",
      "Producer.kt",
      "ProducerCache.kt",
      "Scenario.kt",
      "-include-runtime",
      "-d",
      "scenario.jar",
    ],
    dependencies: ["Producer.kt"],
  },
  miniFill: {
    contract:
      "Handle one broker fill delivery at the callback inside ordersConnector.go. The exchange matcher sends JSON with orderId, not externalReference or a fill timestamp. Pass the nonblank orderId to the supplied idempotent broker ledger operation. Return an error on malformed input, missing/blank IDs, or storage failure so the poll processor can reject the delivery. Do not invent a mapping to a client reference or start a transport.",
    testFile: "scenario_test.go",
    command: ["./scenario"],
    smoke: `package orders
import "testing"
func TestValid(t *testing.T) {
    if err := processFill(\`{"orderId":"a"}\`, func(string) error {return nil}); err != nil { t.Fatal(err) }
}
`,
    oracle: `package orders
import ("testing"; "errors")
func TestValid(t *testing.T) {
    if err := processFill(\`{"orderId":"a"}\`, func(string) error {return nil}); err != nil { t.Fatal(err) }
}

func TestDelivery(t *testing.T) {
    id := "018fcd44-0000-7000-8000-000000000001"
    ledger := map[string]bool{id:false, "another":false}
    err := processFill(\`{"orderId":"\`+id+\`"}\`, func(key string) error { ledger[key]=true; return nil })
    if err != nil || !ledger[id] || ledger["another"] || len(ledger)!=2 { t.Fatal(ledger,err) }
    for _, body := range []string{\`{"externalReference":"another"}\`, \`{\`, \`{"orderId":" "}\`} {
        if processFill(body, func(string) error {t.Fatal("unexpected write"); return nil}) == nil { t.Fatal(body) }
    }
    if processFill(\`{"orderId":"x"}\`,func(string) error{return errors.New("unavailable")}) == nil { t.Fatal("lost storage failure") }
}
`,
    mutations: [
      [
        "return markFilled(event.OrderID)",
        "markFilled(event.OrderID); return nil",
      ],
      [
        'strings.TrimSpace(event.OrderID) == ""',
        'strings.TrimSpace(event.OrderID) == "invalid"',
      ],
    ],
    target: "fill.go",
    starter: `package orders

func processFill(body string, markFilled func(string) error) error {
    return nil
}
`,
    reference: `package orders
import ("encoding/json"; "errors"; "strings")

func processFill(body string, markFilled func(string) error) error {
    var event struct { OrderID string \`json:"orderId"\` }
    if err := json.Unmarshal([]byte(body), &event); err != nil { return err }
    if strings.TrimSpace(event.OrderID) == "" { return errors.New("missing orderId") }
    return markFilled(event.OrderID)
}
`,
    build: [
      "go",
      "test",
      "-c",
      "-o",
      "scenario",
      "fill.go",
      "scenario_test.go",
    ],
  },
  exchangeFill: {
    contract:
      "Harden the existing Go broker fill transition used by HandleOrderFilledEvent. Using the pinned domain types, match externalReference to the stored Order.Reference (not the exchange orderReference). Apply the event timestamp once; redelivery must keep the original timestamp. Reject malformed, mismatched, or timestamp-less events without changing the order. The adapter receives the already loaded order. No live broker or DB.",
    testFile: "scenario_test.go",
    command: ["./scenario"],
    smoke: `package model
import "testing"
func TestDelivery(t *testing.T) {
    o := Order{Reference:"client"}
    if err := applyFill(&o,[]byte(\`{"externalReference":"client","filledTimestamp":"2024-01-02T10:00:00Z"}\`)); err!=nil {t.Fatal(err)}
}
`,
    oracle: `package model
import ("testing"; "reflect")
func TestDelivery(t *testing.T) {
    o := Order{Reference:"client"}
    if err := applyFill(&o,[]byte(\`{"externalReference":"client","filledTimestamp":"2024-01-02T10:00:00Z"}\`)); err!=nil {t.Fatal(err)}
}

func TestLedger(t *testing.T) {
    o := Order{Reference:"client",Instrument:"ABC"}
    fill := func(ref, stamp string) error {return applyFill(&o,[]byte(\`{"externalReference":"\`+ref+\`","orderReference":"exchange","filledTimestamp":"\`+stamp+\`"}\`))}
    start := o
    if fill("wrong","2024-01-02T10:00:00Z")==nil || !reflect.DeepEqual(o,start) {t.Fatal(o)}
    if applyFill(&o,[]byte(\`{"externalReference":"client"}\`))==nil || !reflect.DeepEqual(o,start) {t.Fatal(o)}
    if applyFill(&o,[]byte(\`{\`))==nil || !reflect.DeepEqual(o,start) {t.Fatal(o)}
    if fill("client","2024-01-02T10:00:00Z")!=nil || !o.Filled || o.FilledTimestamp==nil || o.FilledTimestamp.Unix()!=1704189600 {t.Fatal(o)}
    if fill("client","2024-01-03T10:00:00Z")!=nil || o.FilledTimestamp.Unix()!=1704189600 || o.Instrument!="ABC" {t.Fatal(o)}
}
`,
    mutations: [
      ["if order.Filled { return nil }", ""],
      ["e.ExternalReference != order.Reference", 'order.Reference == ""'],
    ],
    target: "fill.go",
    starter: `package model

func applyFill(order *Order, body []byte) error { return nil }
`,
    reference: `package model
import ("encoding/json"; "errors")
func applyFill(order *Order, body []byte) error {
    var e OrderFilledMessage
    if err := json.Unmarshal(body, &e); err != nil { return err }
    if e.ExternalReference == "" || e.ExternalReference != order.Reference || e.FilledTimestamp.IsZero() {
        return errors.New("invalid fill")
    }
    if order.Filled { return nil }
    order.Filled = true
    order.FilledTimestamp = &e.FilledTimestamp
    return nil
}
`,
    build: [
      "go",
      "test",
      "-c",
      "-o",
      "scenario",
      "orders.go",
      "fill.go",
      "scenario_test.go",
    ],
    dependencies: ["orders.go"],
  },
};
