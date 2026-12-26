use fframes::{
    AudioMap, Duration, EncoderOptions, FFramesContext, FFramesSyncedVideoFrame, Frame,
    MediaDirectory, MediaProcessingOptions, RenderOptions, Svgr, Video, cli, pix_fmt::YuvMatrix,
    svgr,
};
use fframes_skia_renderer::cli::SkiaRenderers;
use std::fmt::Write;
use std::process::ExitCode;

struct Parallel;
const WHITE: &str = "#f7f8fa";
const INK: &str = "#17191c";
const CLAY: &str = "#e58c69";
const PROMPT: &str = "Review this PR in parallel.";

fn ramp(f: f32, start: f32, len: f32) -> f32 {
    ((f - start) / len).clamp(0., 1.)
}
fn ease(f: f32, start: f32, len: f32) -> f32 {
    1. - (1. - ramp(f, start, len)).powi(3)
}

fn title<'a>(s: &'static str, y: f32, size: f32, color: &'static str, p: f32) -> Svgr<'a> {
    let base = y + 45. * (1. - p);
    let spacing = -0.055 * size;
    svgr!(<text x="540" y={base} text-anchor="middle" font-family="Inter" font-weight="700"
        font-size={size} letter-spacing={spacing} fill={color} opacity={p}>{s}</text>)
}

fn terminal<'a>(f: f32, ctx: &FFramesContext<'a, '_>) -> Svgr<'a> {
    let enter = ease(f, 72., 12.);
    let scale = 0.91 + 0.09 * enter + 0.045 * ramp(f, 72., 96.);
    let transform = format!(
        "translate(540 {}) scale({scale}) translate(-470 -307)",
        960. + 70. * (1. - enter)
    );
    let icon = ctx.get_image("claude-code.png").unwrap();
    let n = (ramp(f, 83., 45.) * PROMPT.len() as f32).floor() as usize;
    let cmd = &PROMPT[..n];
    let caret = 82. + n as f32 * 28. * 0.6;
    let alpha = if f < 135. { 1. } else { 0. };
    let done = ease(f, 135., 8.);
    let status = if f < 149. {
        "Reading changes…"
    } else {
        "Running 3 agents…"
    };
    let spin = format!("translate(54 499) rotate({})", f * 4.);
    svgr!(<g transform={transform} opacity={enter}>
        <rect x="0" y="10" width="940" height="614" rx="32" fill="#000000" opacity="0.25"/>
        <rect width="940" height="614" rx="32" fill="#151514" stroke="#474644" stroke-width="2"/>
        <circle cx="45" cy="43" r="11" fill="#f36961"/><circle cx="82" cy="43" r="11" fill="#f6be50"/>
        <circle cx="119" cy="43" r="11" fill="#61c45a"/>
        <g font-family="JetBrains Mono">
            <text x="470" y="52" fill="#b1b1ad" text-anchor="middle" font-size="25">"studio — claude"</text>
            <image href={icon.href()} x="48" y="145" width="126" height="96"/>
            <text x="216" y="163" font-size="33" fill={WHITE}>"Claude Code"</text>
            <text x="216" y="211" font-size="28" fill="#aba9a5">"Opus · Claude Max"</text>
            <text x="216" y="255" font-size="28" fill="#aba9a5">"~/code/studio"</text>
            <path d="M38 328H902 M38 434H902" stroke="#676761" stroke-width="2"/>
            <text x="42" y="391" font-size="28" fill={WHITE}>">"</text>
            <text x="82" y="391" font-size="28" fill={WHITE}>{cmd}</text>
            <rect x={caret} y="364" width="16" height="34" fill={WHITE} opacity={alpha}/>
            <g opacity={done}>
                <path d="M0 -11V11 M-11 0H11 M-8 -8L8 8 M-8 8L8 -8" fill="none" stroke={CLAY} stroke-width="3" transform={spin}/>
                <text x="82" y="510" font-size="28" fill={CLAY}>{status}</text>
            </g>
        </g>
    </g>)
}

fn junction<'a>(f: f32, i: usize) -> Svgr<'a> {
    let x = 220. + i as f32 * 320.;
    let label = ["Code", "Tests", "Docs"][i];
    let icon = [
        "M-16 -24L-44 0L-16 24M16 -24L44 0L16 24M8 -36L-8 36",
        "M-18 -36H18M-11 -36V-10L-35 29Q-40 38 -28 38H28Q40 38 35 29L11 -10V-36M-23 12H23",
        "M-28 -38H9L28 -19V38H-28ZM9 -38V-19H28M-13 -3H11M-13 12H4",
    ][i];
    let start = 183. + i as f32 * 4.;
    let p = ramp(f, start, 19.);
    let q = ramp(f, 225. + i as f32 * 3., 20.);
    let reveal = ease(f, start + 14., 11.);
    let a = 1. - p;
    let b = 1. - q;
    let top = 540. * a * a * (1. + 2. * p) + x * p * p * (3. - 2. * p);
    let back = x * b * b * (1. + 2. * q) + 540. * q * q * (3. - 2. * q);
    let ty = 649. + 241. * p;
    let by = 1085. + 238. * q;
    let path = format!("M540 649 C540 729 {x} 810 {x} 890 M{x} 1085 C{x} 1164 540 1244 540 1323");
    let trans = format!(
        "translate({x} {}) scale({})",
        975. + 20. * (1. - reveal),
        0.86 + 0.14 * reveal
    );
    svgr!(<g>
        <path d={path} stroke="#9d9c96" fill="none" stroke-width="2.7" opacity={ease(f,176.,10.)}/>
        <circle cx={top} cy={ty} r="10" fill={INK} opacity={if p>0. && p<1.{1.}else{0.}}/>
        <circle cx={back} cy={by} r="10" fill={INK} opacity={if q>0. && q<1.{1.}else{0.}}/>
        <g transform={trans} opacity={reveal}>
            <rect x="-126" y="-91" width="252" height="201" rx="20" fill="#faf9f5" stroke={INK} stroke-width="3"/>
            <path d={icon} transform="translate(0 -21)" fill="none" stroke={INK} stroke-width="6" stroke-linejoin="round" stroke-linecap="round"/>
            <text text-anchor="middle" y="74" font-family="Inter" font-weight="700" font-size="41" letter-spacing="-2" fill={INK}>{label}</text>
        </g>
    </g>)
}
fn diagram<'a>(f: f32) -> Svgr<'a> {
    let mut grid = String::new();
    for i in 0..28 {
        let n = i * 72;
        write!(grid, "M{n} 0V1920M0 {n}H1080").unwrap();
    }
    let wires = (0..3).map(|i| junction(f, i)).collect::<Vec<_>>();
    let h = title("Three agents.", 362., 130., INK, ease(f, 168., 14.));
    let s = 0.96 + 0.07 * ramp(f, 168., 102.);
    let cam = format!("translate(540 960) scale({s}) translate(-540 -960)");
    let end = ease(f, 241., 13.);
    svgr!(<g>
        <path d={grid} fill="none" stroke="#18181b" stroke-width="1" opacity="0.068"/>
        {h}
        <g transform={cam}>
            {wires}
            <g opacity={ease(f,171.,11.)}>
                <rect x="349" y="539" width="382" height="110" rx="55" fill={INK}/>
                <text x="540" y="609" fill={WHITE} font-family="Inter" font-weight="700" font-size="41" letter-spacing="-2" text-anchor="middle">"Pull request"</text>
            </g>
            <g opacity={end}>
                <circle cx="540" cy="1390" r="67" fill={INK}/>
                <path d="M511 1391l20 20 39 -43" fill="none" stroke={WHITE} stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>
                <text x="540" y="1537" font-family="Inter" font-weight="700" font-size="45" letter-spacing="-2" text-anchor="middle" fill={INK}>"Review"</text>
            </g>
        </g>
    </g>)
}

// Three helical bundles sampled in world space. The camera travels down the
// negative z axis, rolling past the near strands as the far ends come together.
fn ribbons<'a>(f: f32) -> Svgr<'a> {
    let t = ramp(f, 270., 102.);
    let mut strokes = Vec::new();
    for group in 0..3 {
        for j in 0..60 {
            let v = (j as f32 - 30.) / 30.;
            let mut line = String::new();
            let mut tip = (0., 0.);
            let tick = ((j * 13 + group * 7) as f32 * 0.013 + t * 0.84).fract();
            for k in 0..=100 {
                let u = k as f32 / 100.;
                let z = 255. + u * 2500. - t * 175.;
                let phase = group as f32 * 2.094395
                    + u * 4.9
                    + t * 2.5
                    + v * (0.25 + 0.48 * (8. * u + t * 5.).sin());
                let radius =
                    (358. + 110. * (u * 9. + t * 4. + v).cos() + v * 41.) * (1. - u.powi(4));
                let x = 540. + (radius * phase.cos() - 100. * (t * 5. + u * 3.).sin()) * 1180. / z;
                let y = 960. + (radius * phase.sin() + 110. * (u * 3. - t * 4.).cos()) * 1180. / z;
                write!(line, "{}{x:.2} {y:.2}", if k == 0 { "M" } else { "L" }).unwrap();
                if k == (tick * 100.) as i32 {
                    tip = (x, y);
                }
            }
            let tone = if group == 0 {
                CLAY
            } else if group == 1 {
                "#f3ead7"
            } else {
                "#bcc9d6"
            };
            let opacity = 0.14 + 0.32 * (1. - v.abs());
            let width = if j % 9 == 0 { 2.4 } else { 1.2 };
            let r = 1.3 + 3. * (1. - tick);
            let (x, y) = tip;
            strokes.push(svgr!(<g>
                <path d={line} stroke={tone} fill="none" stroke-width={width} opacity={opacity}/>
                <circle cx={x} cy={y} r={r} fill={tone} opacity="0.94"/>
            </g>));
        }
    }
    let words = title("In parallel.", 1450., 140., WHITE, ease(f, 282., 16.));
    svgr!(<g>{strokes}{words}</g>)
}

impl Video for Parallel {
    const FPS: usize = 30;
    const WIDTH: usize = 1080;
    const HEIGHT: usize = 1920;
    fn duration(&self) -> Duration<'_> {
        Duration::Frames(450)
    }
    fn audio(&self) -> AudioMap<'_> {
        AudioMap::none()
    }
    fn render_frame<'a>(&'a self, frame: Frame, ctx: &FFramesContext<'a, '_>) -> Svgr<'a> {
        let i = frame.index;
        let f = i as f32;
        let content = if (168..372).contains(&i) {
            let light = i < 270;
            let paper = ctx
                .get_image(if light { "paper.png" } else { "carbon.png" })
                .unwrap();
            let art = if light { diagram(f) } else { ribbons(f) };
            svgr!(<g><image href={paper.href()} x="-36" y="-48" width="1152" height="2016"/>{art}</g>)
        } else {
            let (start, offset, rate) = match i {
                0..30 => (0, 213, 1.0),
                30..72 => (30, 155, 1.0),
                72..168 => (72, 60, 0.34),
                _ => (372, 280, 0.58),
            };
            let time = (offset as f64 + (f64::from(f) - start as f64) * rate) / 30.;
            let source = frame
                .video_frame_at(ctx, "desk.mp4", time, None)
                .expect("source frame");
            let image = source.into_image();
            let shade = ctx.get_image("lens.png").unwrap();
            // Center-crop the 2160 × 1216 live picture inside the 2160 × 3840 source.
            let push = 3.2 + 0.0031 * (f - start as f32);
            let w = 1080. * push;
            let h = 1920. * push;
            let dim = if (72..168).contains(&i) { 0.52 } else { 0.19 };
            let art = match i {
                0..72 => title("One prompt.", 993., 142., WHITE, ease(f, 2., 16.)),
                72..168 => terminal(f, ctx),
                _ => title("One review.", 993., 145., WHITE, ease(f, 372., 15.)),
            };
            svgr!(<g>
                <image href={image.href()} x={(1080.-w)/2.} y={(1920.-h)/2.} width={w} height={h}/>
                <rect width="1080" height="1920" fill="#07080a" opacity={dim}/>
                <image href={shade.href()} x="-36" y="-48" width="1152" height="2016"/>
                {art}
            </g>)
        };
        let grain = ctx.get_image("grain.png").unwrap();
        let gx = -((i * 23 % 72) as f32);
        let gy = -((i * 37 % 96) as f32);
        svgr!(<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1920" viewBox="0 0 1080 1920">{content}<image href={grain.href()} width="1152" height="2016" x={gx} y={gy}/></svg>)
    }
}

fn main() -> ExitCode {
    let args = cli::parse::<cli::NoArgs>();
    let dir = MediaDirectory::read_folder("media").unwrap();
    let media = dir
        .process_media_source_with_options(MediaProcessingOptions {
            decode_video_audio: false,
        })
        .unwrap();
    let options = RenderOptions {
        media: Some(&media),
        load_system_fonts: false,
        video_encoder_options: EncoderOptions {
            preferred_encoder: Some("libx264"),
            color_matrix: YuvMatrix::Bt709,
            codec_params: Some(&[("crf", "18"), ("preset", "veryfast")]),
            ..Default::default()
        },
        ..Default::default()
    };
    cli::new(&Parallel, options)
        .args(args)
        .renderers(SkiaRenderers::default())
        .run()
}
