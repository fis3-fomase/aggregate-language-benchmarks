package aggbench.protelis.network

import aggbench.protelis.programs.ProgramParams
import aggbench.protelis.sensors.Sensors
import org.protelis.lang.datatype.DeviceUID
import org.protelis.lang.datatype.Field
import org.protelis.lang.datatype.Tuple
import org.protelis.vm.CodePathFactory
import org.protelis.vm.NetworkManager
import org.protelis.vm.SpatiallyEmbeddedDevice
import org.protelis.vm.impl.AbstractExecutionContext
import org.protelis.vm.impl.SimpleExecutionEnvironment

/**
 * Execution context of one benchmark device: exposes pre-computed sensors, workload parameters,
 * and edge weights (`nbrRange`) to Protelis programs.
 */
class DeviceContext(
    private val sensors: Sensors,
    private val params: ProgramParams,
    networkManager: NetworkManager,
    private val codePathFactory: CodePathFactory,
) : AbstractExecutionContext<DeviceContext>(SimpleExecutionEnvironment(), networkManager, codePathFactory),
    SpatiallyEmbeddedDevice<Double> {
    override fun getDeviceUID(): DeviceUID = sensors.uid

    override fun getCurrentTime(): Number = 0.0

    override fun nextRandomDouble(): Double = 0.0

    override fun instance(): DeviceContext = DeviceContext(sensors, params, networkManager, codePathFactory)

    override fun nbrRange(): Field<Double> = buildField({ neighborId: Int -> sensors.weightOrSelf(neighborId) }, sensors.deviceId)

    fun uid(): Double = sensors.deviceId.toDouble()

    fun isSource(): Boolean = sensors.isSource

    fun isTarget(): Boolean = sensors.isTarget

    fun payload(): Tuple = sensors.payload

    fun depth(): Int = params.depth

    fun widthKeys(): Tuple = params.widthKeys

    fun branches(): Int = params.branches
}
