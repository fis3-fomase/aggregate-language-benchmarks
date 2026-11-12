package aggbench.protelis.network

import org.protelis.lang.datatype.impl.IntegerUID
import org.protelis.vm.CodePathFactory
import org.protelis.vm.impl.DefaultTimeEfficientCodePath

/** In-memory message delivery: exports are passed by reference without serialization. */
object InMemoryMessaging : Messaging<ExportMap> {
    override val codePathFactory: CodePathFactory =
        CodePathFactory { stack, _ -> DefaultTimeEfficientCodePath(stack) }

    override fun encode(
        sender: IntegerUID,
        export: ExportMap,
    ): ExportMap = export

    override fun decode(payload: ExportMap): ExportMap = payload
}
