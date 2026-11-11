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
}
