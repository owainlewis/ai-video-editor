//! An illustration occupies either a portrait frame or the space above a take.
//! Stage coordinates are shared, so swapping in footage never squeezes the art.
use super::*;

#[derive(Deserialize)]
pub(super) struct Scene {
    kind: String,
    title: String,
    lines: Vec<String>,
    reveal: f32,
    target: Option<[f32; 2]>,
}

const COPPER: &str = "#ff9667";
const JADE: &str = "#96edd5";
const INK: &str = "#161721";

fn serif<'a>(v: &'a str, y: f32, max: f32, color: &'static str) -> Svgr<'a> {
    let size = max.min(1330. / v.chars().count().max(1) as f32);
    svgr!(<text x="540" y={y} font-size={size} font-family="Georgia" font-style="italic" text-anchor="middle" letter-spacing={-size*0.042} fill={color}>{v}</text>)
}

// A moving fan of lines catches light behind the foreground object.
fn silk<'a>(time: f32, portrait: bool) -> Svgr<'a> {
    use std::fmt::Write;
    let mut d = String::new();
    let y = if portrait { 870. } else { 420. };
    let drift = 155. * (time * 1.35).sin();
    for i in 0..36 {
        let k = i as f32;
        write!(
            d,
            "M-20 {} C360 {} 630 {} 1100 {} ",
            y + 58. + k * 13.,
            y - 710. + drift + k * 52.,
            y + 680. - k * 34.,
            y - 450. + drift + k * 8.
        )
        .unwrap();
    }
    svgr!(<path d={d} fill="none" stroke="#ffbb80" stroke-width="1.3" opacity="0.23"/>)
}

impl Scene {
    fn document<'a>(&'a self, t: f32, beat: f32) -> Svgr<'a> {
        let a = ease(t, -0.12, 0.54);
        let tilt = format!("rotate({} 540 440)", -10. + a * 5. + 4.5 * ramp(t, 0., 3.));
        let back = format!("rotate({} 540 440)", -5. + a * 13.);
        let size = (861. / self.title.chars().count().max(1) as f32).min(94.);
        let heading = self.title.as_str();
        let contents = if self.lines.is_empty() && !heading.to_ascii_lowercase().ends_with(".md") {
            svgr!(<g fill="#a39e96"><rect x="219" y="415" width="486" height="28" rx="8"/><rect x="219" y="478" width="571" height="28" rx="8"/><rect x="219" y="541" width="322" height="28" rx="8"/></g>)
        } else if self.lines.is_empty() {
            svgr!(<g><rect x="217" y="426" width="298" height="182" rx="21" stroke={INK} stroke-width="13" fill="none"/>
            <path d="M249 560 V470 H278 L308 510 L338 470 H367 V560 H337 V517 L308 555 L279 517 V560 Z M397 523 H421 V470 H455 V523 H479 L438 569 Z" fill={INK}/></g>)
        } else {
            let lines=self.lines.iter().enumerate().map(|(i,line)|{
                let y=436.+i as f32*70.;
                let size=(934./line.chars().count() as f32).min(54.);
                let visible=ease(t,beat+i as f32*0.12,0.36);
                svgr!(<g><rect x="205" y={y-size} width={670.*visible} height={size+14.} fill="#ffe1a6"/>
                <text x="229" y={y} font-size={size} font-family="JetBrains Mono" fill={INK}>{line.as_str()}</text></g>)
            }).collect::<Vec<_>>();
            svgr!(<g>{lines}</g>)
        };
        svgr!(<g><g transform={back}><rect x="155" y={112.+90.*(1.-a)} width="770" height="674" rx="30" fill="#da6843"/></g>
        <g transform={tilt}><path d="M164 109 H765 L917 261 V755 H164 Z" fill="#100b07" opacity="0.24"/>
        <path d="M155 92 H765 L925 252 V740 H155 Z" fill={PAPER}/>
        <path d="M765 92 L925 252 L745 272 Z" fill="#d7cbbd"/><path d="M765 92 L925 252 H765 Z" fill="#fffefa"/>
        <text x="215" y="206" font-family="JetBrains Mono" font-size="39" fill="#ac5236">{self.title.rsplit_once('.').map_or("",|(_,ext)|ext).chars().take(10).collect::<String>().to_uppercase()}</text>
        <text x="209" y="336" font-family="Inter" font-weight="700" font-size={size} letter-spacing={-0.05*size} fill={INK}>{heading}</text>{contents}</g></g>)
    }

    // One file, two candidate branches. Follow the selected path back to its source.
    fn fork<'a>(&'a self, t: f32, beat: f32) -> Svgr<'a> {
        let read = ease(t, beat, 0.57);
        let path = label(&self.title, 190., 92., PAPER);
        let names=self.lines.iter().enumerate().map(|(i,line)|{
            let x=if i==0 {296.}else{784.};
            let chosen=i==0 && t>=beat;
            let size=(640./line.chars().count() as f32).min(67.);
            svgr!(<g><rect x={x-202.} y="529" width="404" height="138" rx="69" fill={if chosen {JADE}else{"#36303a"}}/>
            <text x={x} y={598.+size*0.33} text-anchor="middle" font-family="JetBrains Mono" font-size={size} fill={if chosen{INK}else{PAPER}}>{line.as_str()}</text></g>)
        }).collect::<Vec<_>>();
        let u = 2. * read.min(0.5);
        let v = 2. * (read - 0.5).max(0.);
        let x = 296. + 122. * (u * u + v * (2. - v));
        let y = 376. + 118. * (1. - u).powi(2) - 123. * v * v;
        svgr!(<g>{path}
        <path d="M296 580 V494 Q296 376 418 376 Q540 376 540 253 Q540 376 662 376 Q784 376 784 494 V580" fill="none" stroke="#776463" stroke-width="8"/>
        <path d="M296 580 V494 Q296 376 418 376 Q540 376 540 253" fill="none" stroke={JADE} opacity={read} stroke-width="9"/>
        {names}<g opacity={read}><circle cx={x} cy={y} r="38" fill={JADE} opacity="0.25"/><circle cx={x} cy={y} r="18" fill={JADE}/>
        <path d="M753 441 L815 503 M815 441 L753 503" stroke={COPPER} stroke-width="14" stroke-linecap="round" opacity={ease(t,beat+0.34,0.22)}/></g></g>)
    }

    fn steps<'a>(&'a self, t: f32, beat: f32, len: f32) -> Svgr<'a> {
        let n = self.lines.len() as f32;
        let start = if self.title.is_empty() { 432. } else { 490. };
        let title = serif(&self.title, 177., 99., PAPER);
        let items=self.lines.iter().enumerate().map(|(i,line)|{
            let y=start+(i as f32-(n-1.)/2.)*189.;
            let a=ease(t,if i==0{-0.15}else{beat.max(0.24)+(len-beat)*0.5*(i-1) as f32},0.35);
            let size=(949./line.chars().count().max(1) as f32).min(76.);
            let last=i+1==self.lines.len();
            let tr=format!("translate({} {})",52.*(1.-a),y);
            let no=format!("{:02}",i+1);
            svgr!(<g transform={tr} opacity={a}><rect x="98" y="-79" width="884" height="158" rx="27" fill={if last {PAPER}else{"#2d2a30"}}/>
                <text x="148" y="16" font-family="JetBrains Mono" font-size="46" fill={if last{"#af4521"}else{COPPER}}>{no}</text>
                <text x="264" y={size*0.35} font-family="Inter" font-weight="700" font-size={size} letter-spacing={-size*0.04} fill={if last{INK}else{PAPER}}>{line.as_str()}</text></g>)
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
        let beat = self.reveal.min(len * 0.76);
        let title = self.title.as_str();
        match self.kind.as_str() {
            "file" => self.document(t, beat),
            "branches" => self.fork(t, beat),
            "sequence" => self.steps(t, beat, len),
            "terminal" => {
                let cue = beat.min(len * 0.38);
                let typing = terminal(title, t - cue, len - cue);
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
                        svgr!(<g opacity={a}><path d={format!("M{x} {y} L{x} {cy}")} stroke={PEACH} stroke-width="6"/>
                        <g transform={tr}><rect x="74" y="-83" width="932" height="182" rx="23" fill="#090909" opacity="0.22"/>
                        <rect x="74" y="-91" width="932" height="182" rx="23" fill={PEACH}/>
                        <text x="540" y={font*0.33} font-family="JetBrains Mono" font-size={font} fill={INK} text-anchor="middle">{value.as_str()}</text></g></g>)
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
                if portrait && !title.is_empty() && s.population.is_none() {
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
            "action" => action(title, t, s.cue(len)),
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
            "comment" => comment(title, t, len),
            "quote" => {
                let mark = if title.is_empty() { "“" } else { title };
                let head = serif(
                    mark,
                    253.,
                    if title.is_empty() { 214. } else { 133. },
                    COPPER,
                );
                let words = rows(&self.lines, 492., 110., INK, t);
                svgr!(<g>{head}{words}</g>)
            }
            "stat" => {
                let a = label(title, 359., 305., PAPER);
                let b = rows(&self.lines, 600., 85., PEACH, t);
                svgr!(<g>{a}{b}</g>)
            }
            _ => {
                let lead = rows(&self.lines, 294., 117., PEACH, t);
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

    pub(super) fn film<'a>(
        &'a self,
        s: &'a Shot,
        ctx: &FFramesContext<'a, '_>,
        frame: &Frame,
        t: f32,
        len: f32,
        now: f32,
    ) -> Svgr<'a> {
        let portrait = s.clip.is_none();
        let light = ctx.get_image("ember.png").unwrap();
        let y = if portrait { -157. } else { -596. };
        let paper = matches!(
            self.kind.as_str(),
            "action" | "tools" | "quote" | "repo" | "comment"
        );
        let bg = if paper {
            let texture = ctx.get_image("paper.png").unwrap();
            svgr!(<image href={texture.href()} x="-36" y="-48" width="1152" height="2016"/>)
        } else {
            svgr!(<image href={light.href()} x={-180.+140.*(now*0.93).sin()} y={y+117.*(now*0.66).cos()} width="1440" height="2240"/>)
        };
        let silk = if paper
            || matches!(
                self.kind.as_str(),
                "title" | "quote" | "branches" | "capture"
            ) {
            svgr!(<g/>)
        } else {
            silk(now, portrait)
        };
        let panel = self.panel(s, ctx, frame, t, len, portrait);
        let amount = if s.sustained { 0.14 } else { 0.072 };
        // A change of shot size on a spoken cue. Captures always stay at or below native pixels.
        let punch = if portrait
            && matches!(
                self.kind.as_str(),
                "file" | "branches" | "title" | "compare" | "sequence" | "terminal" | "quote"
            ) {
            let at = if self.reveal > 0.25 {
                self.reveal
            } else {
                len * 0.49
            };
            let extra = if matches!(self.kind.as_str(), "branches" | "file" | "title") {
                0.14
            } else {
                0.065
            };
            extra * ease(t, at - 0.045, 0.16)
        } else {
            0.
        };
        let scale =
            1. + punch - amount * (1. - ramp(t, 0., len)) - 0.055 * (1. - ease(t, -0.07, 0.33));
        let art = push(panel, scale, (540., 432.));
        if let Some(file) = &s.clip {
            let image = frame
                .video_frame_at(ctx, file, now.into(), None)
                .unwrap()
                .into_image();
            return svgr!(<g>{bg}{silk}{art}<image href={image.href()} x="0" y="1056" width="1080" height="864"/></g>);
        }
        let offset = if s.population.is_some() && s.change.is_none() {
            137
        } else if self.kind == "capture" && !self.title.is_empty() && s.change.is_none() {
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
            let body = dots.draw(ease(t, self.reveal.min(len * 0.44), 0.69), 180., 715., JADE);
            svgr!(<g transform="translate(0 944)">{body}</g>)
        } else {
            svgr!(<g/>)
        };
        svgr!(<g>{bg}{silk}<g transform={tr}>{art}</g>{chart}</g>)
    }
}

pub(super) fn subtitles(text: &str) -> Svgr<'_> {
    svgr!(<g><rect x="60" y="1456" width="960" height="152" rx="35" fill="#111114" opacity="0.92"/>
    <text x="540" y="1558" font-family="Inter" font-size="72" letter-spacing="-2.8" fill={PAPER} text-anchor="middle">{text}</text></g>)
}
