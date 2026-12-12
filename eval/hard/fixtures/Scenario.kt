import com.ph.sintropyengine.broker.channel.model.*
import com.ph.sintropyengine.broker.channel.repository.ChannelRepository
import com.ph.sintropyengine.broker.channel.service.ChannelService
import com.ph.sintropyengine.broker.consumption.model.*
import com.ph.sintropyengine.broker.consumption.repository.*
import com.ph.sintropyengine.broker.consumption.service.*
import com.ph.sintropyengine.broker.producer.model.Producer
import com.ph.sintropyengine.broker.producer.repository.ProducerRepository
import com.ph.sintropyengine.broker.producer.service.ProducerService
import com.ph.sintropyengine.broker.shared.observability.ObservabilityService
import java.util.UUID

class Broker {
    val producers = ProducerRepository()
    val channels = ChannelRepository()
    val messages = MessageRepository()
    val failed = DeadLetterQueueRepository()
    val recovery = DeadLetterQueueService()
    val metrics = ObservabilityService()
    val routes = ChannelService(channels)
    val publisher = ProducerService(routes, producers, messages, failed)
    val circuits = CircuitBreakerService(CircuitBreakerRepository(channels), routes, recovery, metrics)
    fun send(key: String) = publisher.publishMessage(MessagePreStore(null, "orders", "shop", key, "{}", "{}"))
}

fun main() {
    val b = Broker()
    b.routes.createChannel("orders", ChannelType.STREAM, listOf("buy"))
    val shop = b.publisher.createProducer("shop")
    check(b.send("buy").producerId == shop.producerId)
}
