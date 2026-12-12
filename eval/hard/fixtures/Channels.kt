package com.ph.sintropyengine.broker.channel.repository

import com.ph.sintropyengine.broker.channel.model.*
import com.ph.sintropyengine.broker.consumption.model.CircuitState
import java.util.UUID

class ChannelRepository {
    private val rows = linkedMapOf<UUID, Channel>()
    private var sequence = 0L
    var reads = 0
    fun save(channel: Channel): Channel {
        val id = UUID(2, ++sequence)
        rows[id] = channel.copy(channelId = id)
        return snapshot(rows.getValue(id))
    }
    private fun snapshot(channel: Channel) = channel.copy(routingKeys = channel.routingKeys.toMutableList())
    fun findById(id: UUID): Channel? {
        reads++
        return rows[id]?.let(::snapshot)
    }
    fun findByName(name: String): Channel? {
        reads++
        return rows.values.find { it.name == name }?.let(::snapshot)
    }
    fun findByNameAndRoutingKey(name: String, routingKey: String) =
        findByName(name)?.takeIf { it.containsRoutingKey(routingKey) }
    fun findByIds(ids: Set<UUID>): Map<UUID, Channel> {
        reads++
        return rows.filterKeys { it in ids }.mapValues { snapshot(it.value) }
    }
    fun findAll(): List<Channel> {
        reads++
        return rows.values.map(::snapshot)
    }
    fun delete(channelId: UUID) { rows.remove(channelId) }
    fun addRoutingKey(channelId: UUID, routingKey: String) {
        rows.getValue(channelId).routingKeys.add(routingKey)
    }
    fun state(id: UUID, key: String) = if (rows.getValue(id).isCircuitOpen(key)) CircuitState.OPEN else CircuitState.CLOSED
    fun close(id: UUID, key: String) {
        val row = rows.getValue(id)
        rows[id] = row.copy(routingKeysCircuitState = row.routingKeysCircuitState.filterNot { it.routingKey == key })
    }
}
