package aggbench.protelis.network

import com.google.common.hash.Hashing
import org.protelis.lang.datatype.DeviceUID
import org.protelis.lang.datatype.impl.IntegerUID
import org.protelis.vm.CodePathFactory
import org.protelis.vm.impl.HashingCodePathFactory
import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream
import java.io.ObjectInputStream
import java.io.ObjectOutputStream
import java.util.Collections

/**
 * Protelis's networked wire format: SHA-256 hashed [org.protelis.vm.CodePath]s inside a
 * `Map<DeviceUID, Map<CodePath, Any>>` envelope encoded with [ObjectOutputStream].
 */
class JavaStreamMessaging : Messaging<ByteArray> {
    val pathFactory = FrameCountingCodePathFactory(HashingCodePathFactory(Hashing.sha256()))

    override val codePathFactory: CodePathFactory get() = pathFactory

    override fun encode(
        sender: IntegerUID,
        export: ExportMap,
    ): ByteArray {
        val envelope = Collections.singletonMap<DeviceUID, ExportMap>(sender, LinkedHashMap(export))
        return ByteArrayOutputStream().use { buffer ->
            ObjectOutputStream(buffer).use { stream -> stream.writeObject(envelope) }
            buffer.toByteArray()
        }
    }

    @Suppress("UNCHECKED_CAST")
    override fun decode(payload: ByteArray): ExportMap =
        ObjectInputStream(ByteArrayInputStream(payload)).use { stream ->
            val envelope = stream.readObject() as Map<DeviceUID, ExportMap>
            envelope.values.single()
        }
}
