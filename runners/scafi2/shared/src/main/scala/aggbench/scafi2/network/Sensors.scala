package aggbench.scafi2.network

import aggbench.scafi2.programs.SensorNames
import aggbench.scafi2.topology.Topology

/** Sensor readings of one device, in the shape ScaFi 2 contexts expect. */
final case class DeviceSensors(local: Map[String, Any], neighbouring: Map[String, Map[Int, Any]])

object Sensors {
  private val PayloadStep = 0.001

  /** `foldhoodPlus` evaluates its expression on the device too, so `nbrRange` needs a self entry.
    */
  private val DistanceToSelf = 0.0

  def of(topology: Topology, payloadLength: Int): IndexedSeq[DeviceSensors] =
    topology.devices.map { device =>
      DeviceSensors(
        local = Map(
          SensorNames.IsSource -> topology.sources.contains(device),
          SensorNames.IsTarget -> topology.targets.contains(device),
          SensorNames.Payload -> payload(device, payloadLength)
        ),
        neighbouring = Map(
          SensorNames.NBR_RANGE -> (topology.weightsOf(device) + (device -> DistanceToSelf))
        )
      )
    }

  private def payload(device: Int, length: Int): Array[Double] =
    Array.tabulate(length)(component => (device + 1) + PayloadStep * component)
}
