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

// One selection frame. Keep the source image and its outline in the
// same transform and compensate the stroke for any parent scale.
pub(super) fn selection([x, y, w, h]: [f32; 4], scale: f32, p: f32) -> Svgr<'static> {
    use style::selection::*;
    let inset = (1. - p) * 13. / scale;
    let side = HANDLE * (0.65 + 0.35 * p) / scale;
    let (x, y, w, h) = (x - inset, y - inset, w + 2. * inset, h + 2. * inset);
    let handles = [(x,y),(x+w,y),(x,y+h),(x+w,y+h)].map(|(cx,cy)|{
        svgr!(<rect x={cx-side/2.} y={cy-side/2.} width={side} height={side} fill="#fff"/>)
    }).into_iter().collect::<Vec<_>>();
    svgr!(<g opacity={p} stroke={BLUE} stroke-width={STROKE/scale}>
        <rect x={x} y={y} width={w} height={h} fill="none"/>{handles}
    </g>)
}
