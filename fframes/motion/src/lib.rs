//! Studio's portrait primitives. Coordinates use a 1080-wide canvas.
//! All times are local seconds. Components return subtrees for further composition.
use fframes::{FFramesContext, FFramesSyncedVideoFrame, Frame, Svgr, svgr};
use std::fmt::Write;

pub const INK: &str = "#111214";
pub const WHITE: &str = "#f7f8fa";
pub const PAPER: &str = "#f2f0ea";

pub fn ramp(t: f32, start: f32, length: f32) -> f32 {
    ((t - start) / length).clamp(0., 1.)
}
pub fn ease(t: f32, start: f32, length: f32) -> f32 {
    1. - (1. - ramp(t, start, length)).powi(3)
}
pub fn push<'a>(body: Svgr<'a>, scale: f32, center: (f32, f32)) -> Svgr<'a> {
    let (x, y) = center;
    let cam = format!("translate({x} {y}) scale({scale}) translate(-{x} -{y})");
    svgr!(<g transform={cam}>{body}</g>)
}
pub fn title<'a>(words: &'a str, y: f32, size: f32, ink: &'a str, p: f32) -> Svgr<'a> {
    svgr!(<text font-family="Inter" font-weight="700" font-size={size} letter-spacing={-0.057*size} fill={ink} x="540" y={y+size*0.38*(1.-p)} text-anchor="middle" opacity={p}>{words}</text>)
}
pub fn marker<'a>(
    x: f32,
    y: f32,
    width: f32,
    height: f32,
    progress: f32,
    ink: &'a str,
) -> Svgr<'a> {
    let w = width * progress;
    if w <= 0. {
        return svgr!(<g/>);
    }
    svgr!(<g><rect x={x} y={y} width={w} height={height} fill={ink} opacity="0.14"/>
    <path d={format!("M{x} {}h{w}",y+height)} stroke={ink} stroke-width="3"/></g>)
}
pub fn stage<'a>(ctx: &FFramesContext<'a, '_>, light: bool) -> Svgr<'a> {
    let bg = ctx
        .get_image(if light { "paper.png" } else { "carbon.png" })
        .unwrap();
    let mut grid = String::new();
    for i in 0..27 {
        let x = i * 80 + 20;
        write!(grid, "M{x} 0V1920M0 {x}H1080").unwrap();
    }
    svgr!(<g><image href={bg.href()} x="-36" y="-48" width="1152" height="2016"/>
    <path d={grid} stroke={if light{INK}else{WHITE}} stroke-width="1" opacity="0.055"/></g>)
}

pub fn finish<'a>(ctx: &FFramesContext<'a, '_>, i: usize, body: Svgr<'a>) -> Svgr<'a> {
    let grain = ctx.get_image("grain.png").unwrap();
    let gx = -((i * 23 % 72) as f32);
    let gy = -((i * 37 % 96) as f32);
    svgr!(<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1920" viewBox="0 0 1080 1920">{body}<image href={grain.href()} x={gx} y={gy} width="1152" height="2016"/></svg>)
}

/// Center the active picture of letterboxed 9:16 footage. For a split shot,
/// cover the lower portion with the next layer starting at the seam.
pub fn footage<'a>(
    ctx: &FFramesContext<'a, '_>,
    frame: &Frame,
    source: &'a str,
    at: f32,
    scale: f32,
    center_y: f32,
    dim: f32,
) -> Svgr<'a> {
    let clip = frame
        .video_frame_at(ctx, source, at.into(), None)
        .expect("missing footage frame")
        .into_image();
    let vignette = ctx.get_image("lens.png").unwrap();
    let w = 1080. * scale;
    let h = 1920. * scale;
    svgr!(<g>
    <image href={clip.href()} x={540.-w/2.} y={center_y-h/2.} width={w} height={h}/>
    <rect width="1080" height="1920" fill="#07080a" opacity={dim}/>
    <image href={vignette.href()} x="-36" y="-48" width="1152" height="2016"/>
    </g>)
}

pub fn terminal<'a>(
    heading: &'a str,
    command: &'a str,
    rows: [&'a str; 3],
    t: f32,
    typing: f32,
    selected: Option<(usize, f32)>,
) -> Svgr<'a> {
    let p = ease(t, 0., 0.34);
    let count = (ramp(t, 0.13, typing) * command.chars().count() as f32).floor() as usize;
    let shown = command.chars().take(count).collect::<String>();
    let cursor = 142. + count as f32 * 31.2;
    let transform = format!("translate(0 {})", 38. * (1. - p));
    let lines=rows.into_iter().enumerate().map(|(i,s)|{
        let y=1005.+i as f32*79.;
        let active=selected.filter(|(n,_)|*n==i).map_or(0.,|(_,v)|v);
        let mark=marker(112.,y-51.,s.chars().count() as f32*28.2+20.,68.,active,WHITE);
        svgr!(<g opacity={ease(t,typing+0.16+i as f32*0.08,0.22)}>{mark}<text x="122" y={y} font-size="47" fill={WHITE}>{s}</text></g>)
    }).collect::<Vec<_>>();
    svgr!(<g transform={transform} opacity={p} font-family="JetBrains Mono">
        <rect x="65" y="636" width="950" height="635" rx="32" fill="#000000" opacity="0.24"/>
        <rect x="65" y="620" width="950" height="635" rx="32" fill="#101113" fill-opacity="0.94" stroke="#5c5c59" stroke-width="2"/>
        <g fill="#92938d"><circle cx="117" cy="681" r="9"/><circle cx="148" cy="681" r="9"/><circle cx="179" cy="681" r="9"/></g>
        <text x="540" y="694" font-size="33" text-anchor="middle" fill={WHITE}>{heading}</text>
        <path d="M66 740H1014 M110 910H970" stroke="#4d4e4e" stroke-width="2"/>
        <text x="102" y="850" font-size="52" fill={WHITE}>">"</text>
        <text x="142" y="850" font-size="52" fill={WHITE}>{shown}</text>
        <rect x={cursor} y="801" width="25" height="57" fill={WHITE} opacity={if t<typing+0.3{1.}else{0.}}/>
        {lines}
    </g>)
}

/// A countable, row-major population. Draw just two paths regardless of count.
pub struct Population {
    pub total: usize,
    pub selected: usize,
    pub columns: usize,
}
impl Population {
    pub fn count(&self, p: f32) -> usize {
        (self.selected.min(self.total) as f32 * p.clamp(0., 1.)).round() as usize
    }
    pub fn draw<'a>(&self, p: f32, top: f32, width: f32, ink: &'a str) -> Svgr<'a> {
        let pitch = width / self.columns.max(1) as f32;
        let n = self.count(p);
        let mut on = String::new();
        let mut off = String::new();
        for i in 0..self.total {
            let x = 540. - width / 2. + (0.5 + (i % self.columns.max(1)) as f32) * pitch;
            let y = top + (i / self.columns.max(1)) as f32 * pitch;
            let d = if i < n { &mut on } else { &mut off };
            write!(d, "M{x:.1} {y:.1}h0.1").unwrap();
        }
        svgr!(<g stroke={ink} stroke-linecap="round" stroke-width={pitch*0.55}><path d={off} opacity="0.21"/><path d={on}/></g>)
    }
}

/// Cubic link with a travelling signal. Control points share endpoint x coordinates.
pub fn wire<'a>(a: (f32, f32), b: (f32, f32), p: f32, ink: &'a str) -> Svgr<'a> {
    let (x, y) = a;
    let (u, v) = b;
    let k = (y + v) / 2.;
    let q = 1. - p;
    let cx = x + (u - x) * p * p * (3. - 2. * p);
    let cy = y * q * q * q + 3. * k * p * q + v * p * p * p;
    svgr!(<g><path d={format!("M{x} {y}C{x} {k} {u} {k} {u} {v}")} fill="none" stroke={ink} stroke-width="3" opacity="0.44"/>
    <circle cx={cx} cy={cy} r="12" fill={ink} opacity={if p>0.&&p<1.{1.}else{0.}}/></g>)
}
pub fn node<'a>(
    label: &'a str,
    x: f32,
    y: f32,
    width: f32,
    progress: f32,
    light: bool,
) -> Svgr<'a> {
    let (ink, fill) = if light { (INK, PAPER) } else { (WHITE, INK) };
    let mov = format!("translate({x} {y}) scale({})", 0.93 + 0.07 * progress);
    svgr!(<g opacity={progress} transform={mov}>
        <rect x={-width/2.+3.} y="-55" width={width} height="118" rx="22" stroke={ink} stroke-width="2" opacity="0.3"/>
        <rect x={-width/2.} y="-59" width={width} height="118" rx="22" stroke={ink} stroke-width="3" fill={fill}/>
        <text y="15" font-family="Inter" font-size="45" font-weight="700" letter-spacing="-2" fill={ink} text-anchor="middle">{label}</text></g>)
}
pub fn chapter<'a>(image: Svgr<'a>, number: &'a str, words: [&'a str; 2], p: f32) -> Svgr<'a> {
    let y = 855. - 45. * p;
    let numeral = title(number, 974., 314., WHITE, ease(p, 0., 0.45));
    let a = title(words[0], 1210., 99., WHITE, ease(p, 0.14, 0.56));
    let b = title(words[1], 1315., 99., WHITE, ease(p, 0.23, 0.65));
    svgr!(<g>{image}<rect x="0" y={y} width="1080" height="1200" fill={INK}/>
    {numeral}<path d={format!("M{} 1061h{}",540.-90.*p,180.*p)} stroke={WHITE} stroke-width="3"/>{a}{b}</g>)
}
/// A window for article excerpts or app states. Body coordinates are relative to
/// the top of the content area, with 100 units of margin on both sides.
pub fn browser<'a>(host: &'a str, top: f32, h: f32, body: Svgr<'a>) -> Svgr<'a> {
    let layout = format!("translate(0 {top})");
    svgr!(<g transform={layout}>
        <rect x="64" y="19" width="952" height={h+100.} fill={INK} opacity="0.09" rx="34"/>
        <rect x="64" width="952" height={h+100.} rx="34" fill="#fdfcf9" stroke="#cdccc7" stroke-width="2"/>
        <path d="M64 100H1016" stroke="#d8d7d4" stroke-width="2"/>
        <g fill="#bab9b5"><circle cx="118" cy="51" r="9"/><circle cx="150" cy="51" r="9"/><circle cx="182" cy="51" r="9"/></g>
        <text x="540" y="62" font-size="32" font-family="JetBrains Mono" fill={INK} text-anchor="middle">{host}</text>
        <path d="M958 43a16 16 0 1 0 1 15M958 30V44H945" stroke={INK} fill="none" stroke-width="3"/>
        <g transform="translate(0 100)">{body}</g>
    </g>)
}

pub mod split;
