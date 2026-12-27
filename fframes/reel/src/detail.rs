//! Reframe the original pixels. No OCR text is drawn or sent to the renderer.
use super::*;

// The excerpt uses the very same decoded frame as its surroundings. A moving
// cursor or a new keystroke stays in sync through the entire move.
fn lift_rect([w, h]: [usize; 2], [u, v, du, dv]: [f32; 4], p: f32) -> [f32; 5] {
    let (w, h) = (w as f32, h as f32);
    let (cw, ch) = (w * du, h * dv);
    let fit = (944. / cw).min(640. / ch).min(1.65);
    let end_scale = if h > 864. { fit } else { fit.max(1.) };
    let k = 1. + p * (end_scale - 1.);
    let x = 540. + w * (u + du / 2. - 0.5) * (1. - p) - cw * k / 2.;
    // A full-height result needs to clear the caption at 1128px.
    let centre = if h > 864. { 960. - 224. * p } else { 432. };
    let y = centre + h * (v + dv / 2. - 0.5) * (1. - p) - ch * k / 2.;
    [x, y, cw * k, ch * k, k]
}

pub(super) fn lift<'a>(
    href: std::sync::Arc<fframes::usvgr::PreloadedImageData>,
    size: [usize; 2],
    area: [f32; 4],
    elapsed: f32,
    remaining: f32,
) -> Svgr<'a> {
    let (w, h) = (size[0] as f32, size[1] as f32);
    let p = ease(elapsed, 0., reveal_duration(0., remaining, 0.36));
    let [x, y, rw, rh, k] = lift_rect(size, area, p);
    let (left, top) = (540. - w / 2., (if h > 864. { 960. } else { 432. }) - h / 2.);
    let [u, v, du, dv] = area;
    svgr!(<g>
      <image href={href.clone()} x={left} y={top} width={w} height={h}/>
      <rect x={left} y={top} width={w} height={h} fill="#090b0b" opacity={0.75*p}/>
      <rect x={left+w*u} y={top+h*v} width={w*du} height={h*dv} fill="#111313" opacity={p}/>
      <rect x={x} y={y+14.*p} width={rw} height={rh} rx={14.*p} fill="#000" opacity={0.45*p}/>
      <defs><clipPath id="excerpt"><rect x={x} y={y} width={rw} height={rh} rx={14.*p}/></clipPath></defs>
      <g clip-path="url(#excerpt)">
        <image href={href} x={x-w*u*k} y={y-h*v*k} width={w*k} height={h*k}/>
      </g>
    </g>)
}

#[derive(Deserialize)]
pub(super) struct Detail {
    pub(super) at: f32,
    #[serde(rename = "box")]
    area: [f32; 4],
}

#[derive(Deserialize)]
pub(super) struct Scan {
    pub(super) file: String,
    size: [f32; 2],
    pub(super) details: Vec<Detail>,
}

impl Scan {
    fn camera(&self, t: f32) -> (f32, f32, f32) {
        let [w, h] = self.size;
        let mut scale = (1040. / w).min(816. / h).min(1.);
        let mut x = (1080. - w * scale) / 2.;
        let mut y = (864. - h * scale) / 2.;
        let fit = (x, y, scale);
        if self.details.last().is_none_or(|d| t >= d.at + 1.5) {
            return fit;
        }
        for d in self.details.iter().take_while(|d| t >= d.at - 0.10) {
            let [l, top, width, height] = d.area;
            let to = (880. / width)
                .min(66. / height)
                .min(1.75)
                .max(scale.min(1.));
            // Keep short lines attached to the surrounding app, even at an edge.
            let tx = (540. - to * (l + width / 2.))
                .clamp((1080. - w * to).min(0.), (1080. - w * to).max(0.));
            let ty = (400. - to * (top + height / 2.))
                .clamp((864. - h * to).min(0.), (864. - h * to).max(0.));
            let p = ease(t, d.at - 0.10, 0.39);
            scale += (to - scale) * p;
            x += (tx - x) * p;
            y += (ty - y) * p;
        }
        // Pull back for the result so the value next to a label stays readable.
        if let Some(d) = self.details.last() {
            let p = ease(t, d.at + 1.08, 0.42);
            x += (fit.0 - x) * p;
            y += (fit.1 - y) * p;
            scale += (fit.2 - scale) * p;
        }
        (x, y, scale)
    }

    pub(super) fn feature<'a>(
        &'a self,
        ctx: &FFramesContext<'a, '_>,
        frame: &Frame,
        t: f32,
        len: f32,
        plate: &'a Insert,
        wide: bool,
    ) -> Svgr<'a> {
        let bg = frame
            .video_frame_at(ctx, &plate.file, t.into(), None)
            .unwrap()
            .into_image();
        let movement = ramp(t, 0., len);
        let drift = format!(
            "translate(540 {}) rotate({}) scale({}) translate(-540 -432)",
            if wide { 574. } else { 862. },
            -2.4 + movement * 3.6,
            0.83 + 0.12 * movement
        );
        let scan = self.render(ctx, t);
        svgr!(<g>
            <rect width="1080" height="1920" fill="#101112"/>
            <image href={bg.href()} width="1080" height="1920" opacity="0.62"/>
            <g transform={drift}>{scan}</g>
        </g>)
    }

    pub(super) fn render<'a>(&'a self, ctx: &FFramesContext<'a, '_>, t: f32) -> Svgr<'a> {
        let [w, h] = self.size;
        let (x, y, k) = self.camera(t);
        let image = ctx.get_image(&self.file).unwrap();
        let still = svgr!(<image href={image.href()} x={x} y={y} width={w*k} height={h*k}/>);
        let Some(d) = self.details.iter().rev().find(|d| t >= d.at) else {
            return still;
        };
        let [l, top, width, height] = d.area;
        let left = (x + k * l - 16.).clamp(0., 1080.);
        let right = (x + k * (l + width) + 16.).clamp(0., 1080.);
        let a = (y + k * top - 10.).clamp(0., 864.);
        let b = (y + k * (top + height) + 10.).clamp(0., 864.);
        let mut opacity = ease(t, d.at, 0.23) * (1. - ramp(t, d.at + 0.85, 0.32));
        if let Some(next) = self.details.iter().find(|n| n.at > t) {
            opacity *= 1. - ramp(t, next.at - 0.19, 0.14);
        }
        let veil = svgr!(<g fill="#0b0b0b" opacity={0.57*opacity}>
           <rect x={x} y={y} width={w*k} height={(a-y).max(0.)}/>
           <rect x={x} y={b} width={w*k} height={(y+h*k-b).max(0.)}/>
           <rect x={x} y={a} height={b-a} width={(left-x).max(0.)}/>
           <rect x={right} y={a} height={b-a} width={(x+w*k-right).max(0.)}/>
        </g>);
        // Land below the selected words. Flip at the bottom and right edges.
        let px = (left + (right - left) * 0.79).min(1000.);
        let flip = if b > 716. { -1. } else { 1. };
        let py = if flip < 0. { a } else { b };
        let arrive = ease(t, d.at, 0.33);
        let tr = format!(
            "translate({} {}) scale(0.83 {})",
            px + 55. * (1. - arrive),
            py + flip * (6. + 118. * (1. - arrive)),
            flip * 0.83
        );
        svgr!(<g>{still}{veil}<g transform={tr} opacity={opacity}>
            <path d="M0 0 L24 94 L42 67 L66 104 L82 93 L56 58 L91 51 Z" stroke="#fff" stroke-width="6" stroke-linejoin="round" fill="#121212"/>
        </g></g>)
    }
}

// Fill the space previously used by the solid caption strip without stretching.
pub(super) fn presenter(demo: bool) -> (f32, f32, f32, f32) {
    let h = if demo { 792. } else { 696. };
    let w = 1080. * h / 696.;
    ((1080. - w) / 2., 1920. - h, w, h)
}

fn display_words(text: &str, source: &str) -> String {
    if source.contains('`')
        || source
            .split_whitespace()
            .any(|w| w.starts_with('-') && w.len() > 1)
    {
        return text.to_owned();
    }
    text.split_whitespace()
        .map(|word| {
            if word
                .trim_end_matches('.')
                .contains(['/', '.', '_', '@', '='])
            {
                word.to_owned()
            } else {
                word.to_ascii_uppercase()
            }
        })
        .collect::<Vec<_>>()
        .join(" ")
}

// Keep the caption on the same baseline through a takeover. Leave both
// pictures visible either side of a short piece of type.
pub(super) fn subtitle<'a>(text: &'a str, source: &str, y: f32) -> Svgr<'a> {
    let words = display_words(text, source);
    let n = words.chars().count().max(1) as f32;
    let size = (1420. / n).min(46.);
    let w = size * n * 0.6 + 36.;
    svgr!(<g>
        <rect x={(1080.-w)/2.} y={y-37.} width={w} height="74" rx="11" fill="#111112" opacity="0.94"/>
        <text x="540" y={y+size*0.35} font-size={size} font-family="JetBrains Mono" fill="#fcfbf6" text-anchor="middle">{words}</text>
    </g>)
}

pub(super) fn opening(text: &str, t: f32, wide: bool, reveal: f32) -> Svgr<'_> {
    let y = if wide { 915. } else { 1347. };
    let a = ease(t, -0.12, 0.38);
    let Some((lead, last)) = text
        .trim()
        .rsplit_once(' ')
        .filter(|(l, r)| l.len() <= 18 && r.len() <= 11 && r.chars().all(char::is_alphabetic))
    else {
        let size = (1190. / text.chars().count().max(1) as f32).min(124.);
        return svgr!(<g transform={format!("translate(540 {})",y+64.+30.*(1.-a))} opacity={a}>
            <text font-family="Georgia" font-style="italic" text-anchor="middle" font-size={size} letter-spacing={-size*0.043} fill="#fff7df">{text}</text>
        </g>);
    };
    let label = last.to_uppercase();
    let size = (980. / label.chars().count().max(1) as f32).min(139.);
    let intro = (1060. / lead.chars().count().max(1) as f32).min(80.);
    let hit = ease(t, (reveal - 0.16).clamp(0., 0.18), 0.29);
    let tr = format!("translate(540 {})", y + 20. * (1. - a));
    let tr2 = format!("translate(0 {}) scale(1.19 0.92)", 106. + 30. * (1. - hit));
    svgr!(<g transform={tr} opacity={a}>
        <text font-family="Georgia" font-style="italic" text-anchor="middle" font-size={intro} letter-spacing={-intro*0.045} fill="#fff7df">{lead}</text>
        <g transform={tr2} opacity={hit}>
            <text font-family="Inter" font-weight="700" text-anchor="middle" font-size={size} letter-spacing={-size*0.052} fill="#fffdf5" stroke="#fffdf5" stroke-width="3">{label}</text>
        </g>
    </g>)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn preserve_literal_commands_and_urls() {
        assert_eq!(
            display_words("git status", "Run `git status`"),
            "git status"
        );
        assert_eq!(display_words("--dry-run", "Use --dry-run"), "--dry-run");
        assert_eq!(display_words("open MySite.dev", ""), "OPEN MySite.dev");
    }

    #[test]
    fn caption_seam_preserves_presenter_aspect() {
        assert_eq!(presenter(false), (0., 1224., 1080., 696.));
        let (x, y, w, h) = presenter(true);
        assert_eq!(y, 1128.);
        assert_eq!(y + h, 1920.);
        assert_eq!(x + w / 2., 540.);
        assert!((w / h - 1080. / 696.).abs() < 0.00001);
    }

    #[test]
    fn excerpt_moves_from_its_exact_position_to_the_centre() {
        let area = [0.75, 0.75, 0.25, 0.25];
        assert_eq!(
            lift_rect([960, 800], area, 0.),
            [780., 632., 240., 200., 1.]
        );
        let [x, y, w, h, k] = lift_rect([960, 800], area, 1.);
        assert_eq!((x + w / 2., y + h / 2.), (540., 432.));
        assert_eq!(k, 1.65);
        let portrait = [0., 0.5, 0.5, 0.25];
        assert_eq!(lift_rect([1080, 1920], portrait, 0.)[1], 960.);
        let [_, y, _, h, _] = lift_rect([1080, 1920], portrait, 1.);
        assert!(y + h < 1080.);
        assert_eq!(
            lift_rect([1080, 864], [0., 0., 1., 1.], 1.),
            [0., 0., 1080., 864., 1.]
        );
    }

    #[test]
    fn large_portrait_excerpts_fit_above_the_caption() {
        for height in [0.5, 1.] {
            let rect = [0., 0., 1., height];
            let [x, y, w, h, _] = lift_rect([1080, 1920], rect, 1.);
            assert!(x >= 0. && x + w <= 1080.);
            assert!(y >= 0. && y + h < 1080.);
            assert!((h - 640.).abs() < 0.001);
        }
    }

    #[test]
    fn camera_keeps_corner_targets_visible_and_limits_zoom() {
        let scan = Scan {
            file: String::new(),
            size: [2160., 1400.],
            details: vec![
                Detail {
                    at: 1.,
                    area: [0., 15., 170., 35.],
                },
                Detail {
                    at: 2.,
                    area: [1960., 1340., 190., 40.],
                },
            ],
        };
        assert_eq!(scan.camera(0.), scan.camera(0.87));
        assert_eq!(scan.camera(4.), scan.camera(0.));
        for d in &scan.details {
            let (x, y, k) = scan.camera(d.at + 0.4);
            let [a, b, w, h] = d.area;
            assert!(k <= 1.75 && k > 1.);
            assert!(x + a * k >= 0. && y + b * k >= 0.);
            assert!(x + (a + w) * k <= 1080. && y + (b + h) * k <= 864.);
        }
    }
}
