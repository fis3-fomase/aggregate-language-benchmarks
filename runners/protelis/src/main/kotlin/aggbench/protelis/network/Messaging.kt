package aggbench.protelis.network

import org.protelis.lang.datatype.impl.IntegerUID
import org.protelis.vm.CodePath
import org.protelis.vm.CodePathFactory

/** Shared state produced by a Protelis device in one round, indexed by alignment path. */
typealias ExportMap = Map<CodePath, Any>

/** How messages are encoded and delivered between devices. */
interface Messaging<Payload : Any> {
    /** Factory of the alignment paths used to index shared data. */
    val codePathFactory: CodePathFactory

    /** Encodes the [export] broadcast by [sender]. */
    fun encode(
        sender: IntegerUID,
        export: ExportMap,
    ): Payload

    /** Decodes a [payload] received from a neighbor back into its [ExportMap]. */
    fun decode(payload: Payload): ExportMap
}
