//! Reframe the original pixels. No OCR text is drawn or sent to the renderer.
use super::*;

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

pub(super) fn subtitle(text: &str, y: f32) -> Svgr<'_> {
    let size = (1500. / text.chars().count().max(1) as f32).min(59.);
    svgr!(<g>
        <rect y={y-96.} width="1080" height="192" fill="#0e0f10"/>
        <text x="540" y={y+size*0.33} font-size={size} font-family="JetBrains Mono" fill="#f9f8ef" text-anchor="middle" letter-spacing={-0.04*size}>{text}</text>
    </g>)
}

pub(super) fn opening(text: &str, t: f32, wide: bool) -> Svgr<'_> {
    let size = (1430. / text.chars().count().max(1) as f32).min(136.);
    let y = if wide { 166. } else { 415. };
    let a = ease(t, -0.1, 0.43);
    svgr!(<g transform={format!("translate(540 {})",y+60.*(1.-a))} opacity={a}>
        <text font-family="Georgia" font-style="italic" text-anchor="middle" font-size={size} letter-spacing={-size*0.043} fill="#ffdc89">{text}</text>
    </g>)
}

#[cfg(test)]
mod tests {
    use super::*;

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
