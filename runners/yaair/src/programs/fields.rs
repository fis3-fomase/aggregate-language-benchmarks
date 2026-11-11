//! Folds over YAAIR fields.
//!
//! YAAIR's `Field` offers no iterator over the neighbor values. Its `min_by` is a fold that
//! hands each of them exactly once to the comparator: a comparator that always keeps the
//! current best visits them all, which is the only public way to reach them.

use std::cmp::Ordering;

use yaair::yaair::data::field::Field;

use crate::topology::DeviceId;

/// Calls `visit` on the value of every aligned neighbor (the local value excluded).
pub fn for_each_neighbor<V>(field: &Field<DeviceId, V>, mut visit: impl FnMut(&V)) {
    field.min_by(|neighbor, _best| {
        visit(neighbor);
        Ordering::Greater
    });
}

/// Component-wise sum of the vectors of the device and of its aligned neighbors.
pub fn componentwise_sum(field: &Field<DeviceId, Vec<f64>>) -> Vec<f64> {
    let mut total = field.local().clone();
    for_each_neighbor(field, |vector| {
        total
            .iter_mut()
            .zip(vector)
            .for_each(|(sum, value)| *sum += value);
    });
    total
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::collections::HashMap;

    #[test]
    fn visits_every_neighbor_value_once_and_never_the_local_one() {
        let field = Field::new(0, HashMap::from([(1, 10), (2, 20), (3, 30)]));
        let mut visited = Vec::new();
        for_each_neighbor(&field, |&value| visited.push(value));
        visited.sort_unstable();
        assert_eq!(visited, [10, 20, 30]);
    }

    #[test]
    fn sums_vectors_component_wise_over_the_neighborhood() {
        let neighbors = HashMap::from([(1, vec![10.0, 20.0]), (2, vec![100.0, 200.0])]);
        let field = Field::new(vec![1.0, 2.0], neighbors);
        assert_eq!(componentwise_sum(&field), [111.0, 222.0]);
    }
}
