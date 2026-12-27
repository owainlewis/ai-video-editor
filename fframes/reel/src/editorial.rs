//! An illustration occupies either a portrait frame or the space above a take.
//! Stage coordinates are shared, so swapping in footage never squeezes the art.
use super::*;
#[path = "panels.rs"]
pub(super) mod panels;

#[derive(Deserialize)]
pub(super) struct Scene {
    kind: String,
    title: String,
    lines: Vec<String>,
    reveal: f32,
    symbol: Option<String>,
    values: Option<[f32; 2]>,
    #[serde(default)]
    nodes: Vec<String>,
    link: Option<[usize; 2]>,
    target: Option<[f32; 2]>,
    pub(super) lift: Option<[f32; 4]>,
}

const FOREST: &str = "#16493b";
const MINT: &str = "#dcebe2";
const INK: &str = "#17231f";

fn serif<'a>(v: &'a str, y: f32, max: f32, color: &'static str) -> Svgr<'a> {
    let size = max.min(1180. / v.chars().count().max(1) as f32);
    svgr!(<text x="540" y={y} font-size={size} font-family={style::SERIF} font-style="italic" text-anchor="middle" letter-spacing={-size*0.042} fill={color}>{v}</text>)
}

impl Scene {
    pub(super) fn light(&self) -> bool {
        matches!(
            self.kind.as_str(),
            "tally"
                | "passage"
                | "illustration"
                | "bars"
                | "route"
                | "tree"
                | "action"
                | "tools"
                | "quote"
                | "repo"
                | "file"
                | "branches"
                | "sequence"
        )
    }
    fn document<'a>(&'a self, t: f32, beat: f32) -> Svgr<'a> {
        let size = (1020. / self.title.chars().count().max(1) as f32).min(86.);
        let n = self.lines.len() as f32;
        let top = 432. - 100. - 58. * n;
        let tr = format!("translate(0 {})", top + 28. * (1. - ease(t, -0.08, 0.32)));
        let lines=self.lines.iter().enumerate().map(|(i,line)|{
            let y=239.+i as f32*111.;
            let font=(1190./line.chars().count().max(1) as f32).min(57.);
            let p=ease(t,beat+0.11*i as f32,0.33);
            let w=(line.chars().count() as f32*font*0.61+34.).min(796.);
            svgr!(<g><rect x="160" y={y-font} width={w*p} height={font+20.} rx="5" fill={MINT}/>
              <text x="176" y={y} fill={INK} font-size={font} font-family={style::SANS}>{line.as_str()}</text></g>)
        }).collect::<Vec<_>>();
        svgr!(<g transform={tr}>
          <rect x="92" y="0" width="896" height={200.+116.*n} rx="20" fill="#fff" stroke="#b0bcb5" stroke-width="3"/>
          <path d="M165 61 H206 L228 83 V140 H165 Z M206 61 V83 H228 M180 102 H212 M180 120 H204" fill="none" stroke={FOREST} stroke-width="5" stroke-linejoin="round"/>
          <text x="274" y={100.+size*0.35} font-family={style::SANS} font-size={size} letter-spacing={-size*0.045} font-weight="700" fill={INK}>{self.title.as_str()}</text>
          {lines}</g>)
    }

    fn fork<'a>(&'a self, t: f32, beat: f32, len: f32) -> Svgr<'a> {
        let a = ease(t, beat, reveal_duration(beat, len, 0.42));
        let file = label(&self.title, 243., 82., INK);
        let nodes=self.lines.iter().enumerate().map(|(i,line)|{
            let x=if i==0 {298.}else{782.};
            let selected=i==0 && t>=beat;
            let size=(560./line.chars().count().max(1) as f32).min(66.);
            svgr!(<g opacity={if i==0{1.}else{1.-0.5*a}}>
               <rect x={x-206.} y="559" width="412" height="166" rx="17" fill={if selected{MINT}else{"#ffffff"}} stroke={if selected{FOREST}else{"#909e97"}} stroke-width={if selected{4.}else{2.}}/>
               <text x={x} y={642.+size*0.33} font-family={style::SANS} font-size={size} text-anchor="middle" fill={if selected{FOREST}else{INK}}>{line.as_str()}</text></g>)
        }).collect::<Vec<_>>();
        let x = 298. + 242. * a * a * (3. - 2. * a);
        let y = 559. - 247. * (1.5 * a - 1.5 * a * a + a * a * a);
        svgr!(<g>
          <rect x="158" y="118" width="764" height="194" rx="17" fill="#fff" stroke="#909e97" stroke-width="2"/>
          {file}
          <path d="M298 559 C298 435 540 435 540 312 C540 435 782 435 782 559" fill="none" stroke="#909e97" stroke-width="4"/>
          <path d="M298 559 C298 435 540 435 540 312" fill="none" stroke={FOREST} stroke-width="6" opacity={a}/>
          {nodes}<circle cx={x} cy={y} r="13" fill={FOREST} opacity={if t>=beat{1.}else{0.}}/></g>)
    }

    fn steps<'a>(&'a self, t: f32, beat: f32, len: f32) -> Svgr<'a> {
        let n = self.lines.len() as f32;
        let start = if self.title.is_empty() { 432. } else { 485. };
        let title = label(&self.title, 142., 77., INK);
        let items=self.lines.iter().enumerate().map(|(i,line)|{
            let y=start+(i as f32-(n-1.)/2.)*218.;
            let gap=(len*0.27).min((len-beat).max(0.)*0.35);
            let cue=if i==0{-0.21}else{beat+gap*(i-1) as f32};
            let a=ease(t,cue,reveal_duration(cue,len,0.28));
            let size=(1020./line.chars().count().max(1) as f32).min(65.);
            let last=i+1==self.lines.len();
            let tr=format!("translate(0 {})",y+16.*(1.-a));
            svgr!(<g transform={tr} opacity={a}>
               <path d="M540 -153 V-76 M529 -90 L540 -76 L551 -90" stroke="#788980" stroke-width="4" fill="none" opacity={if i>0{1.}else{0.}}/>
               <rect x="135" y="-65" width="810" height="130" rx="16" fill={if last{MINT}else{"#fff"}} stroke="#81948a" stroke-width="3"/>
               <text x="540" y={size*0.35} text-anchor="middle" font-family={style::SANS} font-weight="700" font-size={size} letter-spacing={-size*0.035} fill={if last{FOREST}else{INK}}>{line.as_str()}</text></g>)
        }).collect::<Vec<_>>();
        svgr!(<g>{title}{items}</g>)
    }

    fn panel<'a>(
        &'a self,
        s: &'a Shot,
        ctx: &FFramesContext<'a, '_>,
        frame: &Frame,
        t: f32,
        len: f32,
        portrait: bool,
    ) -> Svgr<'a> {
        let beat = self.reveal;
        let title = self.title.as_str();
        match self.kind.as_str() {
            "tally" | "example" | "route" | "illustration" | "bars" | "tree" => self.ink(t, len),
            "title" if self.lines.is_empty() => self.ink(t, len),
            "passage" => rows(&self.lines, 432., 112., INK, t),
            "file" => self.document(t, beat),
            "branches" => self.fork(t, beat, len),
            "sequence" => self.steps(t, beat, len),
            "terminal" => {
                let typing = terminal(title, t - beat, len - beat);
                if let (true, Some(x)) = (portrait, s.subjects.first()) {
                    let icon = mark(ctx, &x.mark, 540., -59., 190.);
                    return svgr!(<g>{icon}{typing}</g>);
                }
                typing
            }
            "compare" => change(
                title,
                &self.lines[0],
                &self.lines[1],
                t,
                beat.max(len * 0.23),
            ),
            "capture" => {
                let screen = s.top(ctx, frame, t, len);
                let screen = if let (Some([u, v]), Some(c)) = (self.target, &s.screen) {
                    let [w, h] = c.size;
                    let f = ease(t, beat - 0.27, 0.4);
                    let x = 540. + (u - 0.5) * w as f32;
                    let y = 432. + (v - 0.5) * h as f32;
                    let ring = ramp(t, beat + 0.12, 0.52);
                    let scale = 1. - 0.16 * (ring * std::f32::consts::PI).sin();
                    let sx = if x > 978. { -scale } else { scale };
                    let sy = if y > 750. { -scale } else { scale };
                    let tr = format!(
                        "translate({} {}) scale({sx} {sy})",
                        x + (540. - x) * (1. - f),
                        y - 240. * (1. - f)
                    );
                    let pointer = svgr!(<g opacity={f}><circle cx={x} cy={y} r={24.+ring*95.} stroke="#ffffff" stroke-width="7" fill="none" opacity={1.-ring}/>
                    <g transform={tr}><path d="M0 0 L24 94 L42 67 L66 104 L82 93 L56 58 L91 51 Z" stroke="#fff" stroke-width="6" stroke-linejoin="round" fill="#17161b"/></g></g>);
                    // Restate one exact value in vector type on the far side of the
                    // target. The underlying pixels and the pointer stay registered.
                    let callout = if let Some(value) = self.lines.first() {
                        let cy = if y < 432. { 689. } else { 166. };
                        let a = ease(t, beat + 0.15, 0.24);
                        let font = (1320. / value.chars().count().max(1) as f32).min(75.);
                        let tr = format!("translate(0 {})", cy + 32. * (1. - a));
                        svgr!(<g opacity={a}><path d={format!("M{x} {y} L{x} {cy}")} stroke={MINT} stroke-width="6"/>
                        <g transform={tr}><rect x="74" y="-83" width="932" height="182" rx="23" fill="#090909" opacity="0.22"/>
                        <rect x="74" y="-91" width="932" height="182" rx="23" fill={MINT}/>
                        <text x="540" y={font*0.33} font-family={style::SANS} font-size={font} fill={INK} text-anchor="middle">{value.as_str()}</text></g></g>)
                    } else {
                        svgr!(<g/>)
                    };
                    svgr!(<g>{screen}{callout}{pointer}</g>)
                } else {
                    screen
                };
                if let Some(c) = &s.change {
                    let turn = len * 0.43;
                    // Preserve the recorded result through the last frame. Still images can cut to the diff.
                    if !portrait
                        && (t < turn || s.screen.as_ref().is_some_and(|c| c.file.ends_with(".mp4")))
                    {
                        return screen;
                    }
                    let diff = change(&c.name, &c.before, &c.after, t, beat.max(turn));
                    if !portrait {
                        return diff;
                    }
                    return svgr!(<g><g transform="translate(0 -349)">{screen}</g><g transform="translate(0 352)">{diff}</g></g>);
                }
                let repeated = self.target.is_some() && self.lines.first().is_some_and(|line| line.eq_ignore_ascii_case(title));
                if portrait && self.lift.is_none() && !repeated && !title.is_empty() && s.population.is_none() && s.screen.as_ref().is_none_or(|c| c.scan.is_none()) {
                    let head = label(title, -128., 148., PAPER);
                    let icon = if let Some(x) = s.subjects.first().filter(|x| {
                        matches!(
                            x.mark.as_str(),
                            "claude-code.png" | "claude.png" | "chrome" | "google.png"
                        )
                    }) {
                        mark(ctx, &x.mark, 540., -349., 160.)
                    } else {
                        svgr!(<g/>)
                    };
                    let head = svgr!(<g>{icon}{head}</g>);
                    let pop = push(head, 0.77 + 0.23 * ease(t, -0.12, 0.38), (540., -187.));
                    return svgr!(<g>{pop}{screen}</g>);
                }
                screen
            }
            "action" => self.button(t, s.cue(len)),
            "tools"
                if s.subjects.len() == 1
                    && s.subjects[0].mark == "claude-code.png"
                    && title.is_empty() =>
            {
                let logo = mark(ctx, "claude.png", 540., 302., 205.);
                let name = label(&s.subjects[0].name, 597., 132., INK);
                push(
                    svgr!(<g>{logo}{name}</g>),
                    0.91 + 0.09 * ease(t, -0.09, 0.55),
                    (540., 432.),
                )
            }
            "tools" => {
                let nodes = s
                    .subjects
                    .iter()
                    .enumerate()
                    .map(|(i, x)| tool(ctx, &x.name, &x.mark, i, s.subjects.len(), t - x.at))
                    .collect::<Vec<_>>();
                let extra = if portrait && !title.is_empty() {
                    serif(title, -38., 120., INK)
                } else {
                    svgr!(<g/>)
                };
                svgr!(<g>{extra}{nodes}</g>)
            }
            "repo" => s.top(ctx, frame, t, len),
            "comment" => self.response(t, len),
            "quote" => {
                let mark = if title.is_empty() { "“" } else { title };
                let head = serif(
                    mark,
                    253.,
                    if title.is_empty() { 214. } else { 133. },
                    FOREST,
                );
                let words = rows(&self.lines, 492., 110., INK, t);
                svgr!(<g>{head}{words}</g>)
            }
            "stat" => {
                let a = label(title, 359., 305., PAPER);
                let b = rows(&self.lines, 600., 85., MINT, t);
                svgr!(<g>{a}{b}</g>)
            }
            _ => {
                let lead = rows(&self.lines, 264., 94., MINT, t);
                let head = serif(
                    title,
                    if self.lines.is_empty() { 509. } else { 549. },
                    222.,
                    PAPER,
                );
                svgr!(<g>{lead}{head}</g>)
            }
        }
    }

    fn population_progress(&self, t: f32, len: f32) -> f32 {
        ease(t, self.reveal, reveal_duration(self.reveal, len, 0.69))
    }

    fn insert<'a>(
        insert: &'a Insert,
        ctx: &FFramesContext<'a, '_>,
        frame: &Frame,
        t: f32,
        len: f32,
        full: bool,
        sustained: bool,
        seam: bool,
    ) -> Svgr<'a> {
        let [w, h] = insert.size;
        let x = (1080 - w) / 2;
        let y = if full { (1920 - h) / 2 } else { (1032 - h) / 2 };
        let image = if insert.file.ends_with(".png") {
            let still = ctx.get_image(&insert.file).unwrap();
            svgr!(<image href={still.href()} x={x} y={y} width={w} height={h}/>)
        } else {
            let video = frame
                .video_frame_at(ctx, &insert.file, t.into(), None)
                .unwrap()
                .into_image();
            svgr!(<image href={video.href()} x={x} y={y} width={w} height={h}/>)
        };
        if insert.kind == "proof" {
            let image = if sustained || insert.file.ends_with(".png") {
                push(
                    image,
                    0.946 + 0.054 * ramp(t, 0., len),
                    (540., if full { 960. } else { 516. }),
                )
            } else {
                image
            };
            let head = if full {
                panels::phrase(&insert.label, 345., 98., PAPER, t)
            } else {
                svgr!(<g/>)
            };
            return svgr!(<g><rect width="1080" height="1920" fill="#121416"/>{head}{image}</g>);
        }
        // A slow push on a long photographic take keeps the subject in view.
        // Screens are handled above and never pushed past native resolution.
        let image = if sustained || len > 2.6 {
            push(
                image,
                1. + 0.086 * ramp(t, 0., len),
                (540., if full { 960. } else { 516. }),
            )
        } else {
            image
        };
        // Extend only the photographic plate to the presenter. Keep the
        // overlaid label at its original size and proof captures at 1:1.
        let image = if seam && !full {
            push(image, 1128. / 1032., (540., 0.))
        } else {
            image
        };
        let y = if full { 880. } else { 500. };
        let head = if insert.kind == "cutaway" && insert.label.chars().count() <= 17 {
            serif(&insert.label, y + 38., 136., PAPER)
        } else {
            panels::phrase(&insert.label, y, 110., PAPER, t)
        };
        let shade = if insert.label.is_empty() { 0.12 } else { 0.35 };
        svgr!(<g>{image}<rect width="1080" height="1920" fill="#000" opacity={shade}/>{head}</g>)
    }

    pub(super) fn film<'a>(
        &'a self,
        s: &'a Shot,
        ctx: &FFramesContext<'a, '_>,
        frame: &Frame,
        t: f32,
        len: f32,
        now: f32,
        demo: bool,
    ) -> Svgr<'a> {
        let portrait = s.clip.is_none();
        // Keep the stage still. Only the part under discussion should move.
        let paper = self.light();
        let grid = if paper {
            let lines=(0..25).map(|i|{let n=i*80+20; svgr!(<path d={format!("M{n} 0V1920 M0 {n}H1080")} stroke={FOREST} stroke-width="1.5" opacity="0.045"/>) }).collect::<Vec<_>>();
            svgr!(<g>{lines}</g>)
        } else {
            svgr!(<g/>)
        };
        let bg = svgr!(<g><rect width="1080" height="1920" fill={if paper{"#f6f6f1"}else{style::line::SURFACE}}/>{grid}</g>);
        let art = if let Some(insert) = &s.insert {
            let full = portrait || insert.kind == "cutaway";
            let body = Self::insert(insert, ctx, frame, t, len, full, s.sustained, demo && s.wide);
            if full {
                return body;
            }
            body
        } else {
            let panel = self.panel(s, ctx, frame, t, len, portrait);
            let scale = if s.sustained {
                0.95 + 0.05 * ramp(t, 0., len)
            } else {
                1.
            };
            let art = push(panel, scale, (540., 432.));
            if s.wide {
                svgr!(<g transform="translate(0 84)">{art}</g>)
            } else {
                art
            }
        };
        if let Some(file) = &s.clip {
            let image = frame
                .video_frame_at(ctx, file, now.into(), None)
                .unwrap()
                .into_image();
            if s.wide {
                let (x,y,w,h) = detail::presenter(demo);
                return svgr!(<g>{bg}{art}<image href={image.href()} x={x} y={y} width={w} height={h}/></g>);
            }
            return svgr!(<g>{bg}{art}<image href={image.href()} x="0" y="1056" width="1080" height="864"/></g>);
        }
        if s.screen.as_ref().is_some_and(|c| c.scan.is_some()) {
            // A zoomed page can extend below the picture into the subtitles.
            return svgr!(<g>{bg}<g transform="translate(0 431)">{art}</g>
                <rect y="1360" width="1080" height="560" fill="#111715"/></g>);
        }
        let offset = if s.population.is_some() && s.change.is_none() {
            137
        } else if self.kind == "capture" && self.lift.is_none() && !self.title.is_empty() && s.change.is_none() {
            516
        } else {
            431
        };
        let tr = format!("translate(0 {offset})");
        let chart = if let Some([selected, total]) = s.population.filter(|_| s.change.is_none()) {
            let dots = Population {
                total,
                selected,
                columns: (total as f32 * 2.15).sqrt().ceil() as usize,
            };
            let body = dots.draw(self.population_progress(t, len), 180., 715., MINT);
            svgr!(<g transform="translate(0 944)">{body}</g>)
        } else {
            svgr!(<g/>)
        };
        svgr!(<g>{bg}<g transform={tr}>{art}</g>{chart}</g>)
    }
}

pub(super) fn subtitles(text: &str, light: bool) -> Svgr<'_> {
    svgr!(<text x="540" y="1558" font-family={style::SANS} font-size="72" font-weight="700" letter-spacing="-2.8" fill={if light{FOREST}else{PAPER}} text-anchor="middle">{text}</text>)
}

#[cfg(test)]
mod tests {
    use super::*;
    use fframes::{FFramesMode, TimeBase, VideoSize};

    fn scene(kind: &str, title: &str, lines: &[&str]) -> Scene {
        // This is the late, explicit reveal delivered in cut.json by the planner.
        serde_json::from_value(serde_json::json!({
            "kind": kind, "title": title, "lines": lines, "reveal": 4.5
        }))
        .unwrap()
    }

    fn panel(scene: &Scene, t: f32) -> String {
        let shot = crate::tests::shot();
        let ctx = FFramesContext {
            time_base: TimeBase {
                fps: 30,
                sample_rate: 48000,
            },
            current_video_size: VideoSize {
                width: 1080,
                height: 1920,
            },
            duration_in_frames: 150,
            mode: FFramesMode::Renderer,
            scenes: None,
            media_source: None,
            font_source: None,
            abort_signal: None,
        };
        let frame = Frame::new((t * 30.) as usize, (t * 30.) as usize, 30);
        scene.panel(&shot, &ctx, &frame, t, 5., true).to_string()
    }

    #[test]
    fn branch_stays_neutral_until_its_spoken_cue() {
        let scene = scene("branches", "rules.md", &["main", "feature"]);
        assert_eq!(panel(&scene, 4.4), panel(&scene, 0.));
        assert_ne!(panel(&scene, 4.9), panel(&scene, 0.));
    }

    #[test]
    fn editorial_terminal_does_not_type_before_its_cue() {
        let scene = scene("terminal", "deploy late", &[]);
        assert!(!panel(&scene, 4.4).contains("deploy late"));
        assert!(panel(&scene, 4.95).contains("deploy late"));
    }

    #[test]
    fn sequence_waits_then_fits_remaining_steps_into_the_shot() {
        let scene = scene("sequence", "", &["Plan", "Build", "Verify"]);
        assert_eq!(panel(&scene, 4.4), panel(&scene, 0.5));
        assert_ne!(panel(&scene, 4.95), panel(&scene, 0.5));
    }

    #[test]
    fn example_keeps_the_answer_hidden_until_its_cue() {
        let scene = scene("example", "Result", &["Before", "After"]);
        assert_eq!(panel(&scene, 4.4), panel(&scene, 0.5));
        assert_ne!(panel(&scene, 4.95), panel(&scene, 0.5));
    }

    #[test]
    fn portrait_population_waits_for_the_narrated_number() {
        let scene = scene("stat", "50%", &[]);
        assert_eq!(scene.population_progress(4.4, 5.), 0.);
        assert_eq!(scene.population_progress(4.95, 5.), 1.);
    }
}
