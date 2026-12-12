package com.ph.sintropyengine.broker.consumption.repository

import com.ph.sintropyengine.broker.channel.repository.ChannelRepository
import com.ph.sintropyengine.broker.consumption.model.*
import java.util.UUID

class CircuitBreakerRepository(private val channels: ChannelRepository) {
    fun getCircuitState(channelId: UUID, routingKey: String) = channels.state(channelId, routingKey)
    fun closeCircuit(channelId: UUID, routingKey: String) = channels.close(channelId, routingKey)
    fun findAllOpen() = emptyList<ChannelCircuitBreaker>()
    fun findAllByChannelId(channelId: UUID) = emptyList<ChannelCircuitBreaker>()
    fun findByChannelIdAndRoutingKey(channelId: UUID, routingKey: String): ChannelCircuitBreaker? = null
}
open class MessageRepository {
    val saved = mutableListOf<Message>()
    fun save(input: MessagePreStore, channelId: UUID, producerId: UUID) =
        Message(UUID(3, saved.size.toLong()), null, channelId, producerId, input.routingKey,
            input.message, input.headers, MessageStatus.READY, deliveredTimes = 0).also { saved.add(it) }
}
class DeadLetterQueueRepository : MessageRepository()
