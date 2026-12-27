// A single dot travels once along the path to each named alternative.
use super::*;
use style::line::*;

fn cubic([a, b, c, d]: [f32; 4], t: f32) -> f32 {
    let s = 1. - t;
    s * s * s * a + 3. * s * s * t * b + 3. * s * t * t * c + t * t * t * d
}

pub(super) fn connector(x: [f32; 4], y: [f32; 4], u: f32) -> Svgr<'static> {
    let d = format!(
        "M{} {} C{} {} {} {} {} {}",
        x[0], y[0], x[1], y[1], x[2], y[2], x[3], y[3]
    );
    svgr!(<g><path d={d} stroke={ACCENT} stroke-width={WEIGHT*1.8} fill="none"/>
        <circle cx={cubic(x,u)} cy={cubic(y,u)} r="7" fill={ACCENT}/></g>)
}
