// A family of curves shares two endpoints. A travelling dot uses the same
// cubic as its path. The active line stays visible as the bundle settles.
use super::*;
use style::line::*;

fn cubic([a, b, c, d]: [f32; 4], t: f32) -> f32 {
    let s = 1. - t;
    s * s * s * a + 3. * s * s * t * b + 3. * s * t * t * c + t * t * t * d
}

pub(super) fn bundle(x: [f32; 4], y: [f32; 4], spread: f32, phase: f32, n: usize) -> Svgr<'static> {
    let paths=(0..n).map(|i|{
        let v=if n==1{0.5}else{i as f32/(n-1) as f32};
        let z=v*2.-1.;
        let active=i==n/2;
        let dy=spread*z;
        let d=format!("M{} {} C{} {} {} {} {} {}",x[0],y[0],x[1],y[1]-dy,x[2],y[2]+dy,x[3],y[3]);
        let color=if active{ACCENT}else{"#ece5db"};
        let opacity=if active{0.95}else{0.11+0.17*v};
        svgr!(<path d={d} stroke={color} opacity={opacity} stroke-width={if active{WEIGHT*1.8}else{WEIGHT}} fill="none"/>)
    }).collect::<Vec<_>>();
    let u = phase.fract();
    let px = cubic(x, u);
    let py = cubic(y, u);
    svgr!(<g>{paths}<circle cx={px} cy={py} r="16" opacity="0.14" fill={ACCENT}/><circle cx={px} cy={py} r="6" fill={ACCENT}/></g>)
}

pub(super) fn field(t: f32, y: f32) -> Svgr<'static> {
    let lift = (t * 1.4).sin() * 89.;
    bundle(
        [-74., 340., 748., 1154.],
        [y + 104., y - 310. + lift, y + 274. - lift, y - 70.],
        392. + lift,
        t * 0.34,
        STRANDS,
    )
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
