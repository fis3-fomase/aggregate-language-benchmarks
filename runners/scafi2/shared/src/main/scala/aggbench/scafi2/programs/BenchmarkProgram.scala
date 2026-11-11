package aggbench.scafi2.programs

import aggbench.scafi2.programs.ScafiIncarnation._

/** A ScaFi 2 aggregate program whose round result is one `Double` per device. */
abstract class BenchmarkProgram
    extends AggregateProgram
    with StandardSensors
    with BasicStandardSensorNames {
  override def main(): Double

  protected val Unreachable: Double = Double.PositiveInfinity

  /** Minimum of `value` over the device and its aligned neighbours. */
  protected def nbrMin(value: => Double): Double = foldhood(Unreachable)(math.min)(nbr(value))

  protected def isSource: Boolean = sense[Boolean](SensorNames.IsSource)

  protected def isTarget: Boolean = sense[Boolean](SensorNames.IsTarget)

  /** Weighted hop-by-hop distance from the closest device where `source` holds. */
  protected def distanceTo(source: Boolean): Double =
    share(Unreachable) { (_, nbrDistance) =>
      val throughNeighbours = foldhoodPlus(Unreachable)(math.min)(nbrDistance() + nbrRange())
      mux(source)(0.0)(throughNeighbours)
    }
}
