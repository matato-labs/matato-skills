package com.ph.sintropyengine.broker.producer.repository

import com.ph.sintropyengine.broker.producer.model.Producer
import java.util.UUID

class ProducerRepository {
    private val rows = linkedMapOf<UUID, Producer>()
    private var sequence = 0L
    var reads = 0
    val batches = mutableListOf<Set<UUID>>()
    var refuseDelete = false
    fun save(producer: Producer): Producer {
        val id = UUID(1, ++sequence)
        return producer.copy(producerId = id).also { rows[id] = it }
    }
    fun findById(id: UUID): Producer? {
        reads++
        return rows[id]?.copy()
    }
    fun findByName(name: String): Producer? {
        reads++
        return rows.values.find { it.name == name }?.copy()
    }
    fun findAll(): List<Producer> {
        reads++
        return rows.values.map { it.copy() }
    }
    fun findByIds(ids: Set<UUID>): Map<UUID, Producer> {
        reads++
        batches.add(ids.toSet())
        return rows.filterKeys { it in ids }.mapValues { it.value.copy() }
    }
    fun deleteByName(name: String): Int {
        check(!refuseDelete)
        return if (rows.values.removeIf { it.name == name }) 1 else 0
    }
}
