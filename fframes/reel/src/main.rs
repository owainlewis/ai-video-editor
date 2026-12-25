//! One compiled Fframes composition for every script. Read the timed production
//! plan in the job directory, never compile generated text as code.
use fframes::{
    AudioMap, AudioTimestamp::*, AudioTrack, Compressor, Duration, FFramesContext, Frame, Svgr,
    Video, svgr,
};
use serde::Deserialize;
use studio_motion::*;
#[path = "../../output.rs"]
mod output;

#[derive(Deserialize)]
struct Cut {
    frames: usize,
    shots: Vec<Shot>,
    music: bool,
}
#[derive(Deserialize)]
struct Caption {
    at: f32,
    text: String,
}
#[derive(Deserialize)]
struct Shot {
    captions: Vec<Caption>,
    at: f32,
    kind: String,
    lines: Vec<String>,
    focus: String,
    population: Option<[usize; 2]>,
    clip: Option<String>,
    sound: Option<String>,
}

fn words<'a>(s: &'a Shot, t: f32, center: f32, color: &'static str) -> Svgr<'a> {
    let longest = s.lines.iter().map(|l| l.chars().count()).max().unwrap_or(1) as f32;
    let max_height = if s.population.is_some() { 277. } else { 455. };
    let size = (1390. / longest)
        .min(145.)
        .min(max_height / s.lines.len() as f32);
    let y = center - size * (s.lines.len() as f32 - 1.) * 0.51 + size * 0.31;
    let text = s
        .lines
        .iter()
        .enumerate()
        .map(|(i, line)| {
            title(
                line,
                y + i as f32 * size * 1.02,
                size,
                color,
                ease(t, 0.07 * i as f32, 0.38),
            )
        })
        .collect::<Vec<_>>();
    svgr!(<g>{text}</g>)
}

const GOLD: &str = "#ffda98";
fn serif<'a>(text: &'a str, y: f32, size: f32, color: &'static str, alpha: f32) -> Svgr<'a> {
    let size = size.min(1420. / text.chars().count().max(1) as f32);
    svgr!(<text x="540" y={y} text-anchor="middle" font-size={size} fill={color} font-family="Georgia" font-style="italic" letter-spacing={-0.037*size} opacity={alpha}>{text}</text>)
}

fn caption<'a>(s: &'a Shot, t: f32) -> Svgr<'a> {
    if let Some(c) = s.captions.iter().rev().find(|c| c.at <= t) {
        if s.kind == "title" && s.focus == c.text {
            return svgr!(<g/>);
        }
        let shadow = serif(&c.text, 1456., 89., INK, 0.72);
        let text = serif(&c.text, 1452., 89., WHITE, 1.);
        svgr!(<g>{shadow}{text}</g>)
    } else {
        svgr!(<g/>)
    }
}

fn headline<'a>(s: &'a Shot, t: f32, center: f32) -> Svgr<'a> {
    let n = s.lines.len() as f32;
    let width = s.lines.iter().map(|l| l.chars().count()).max().unwrap_or(1) as f32;
    let size = (1650. / width).min(245.).min(512. / n);
    let labels=s.lines.iter().enumerate().map(|(i,line)|{
        let a=ease(t,-0.07+i as f32*0.055,0.22);
        let y=center+size*(0.40+(i as f32-(n-1.)/2.)*1.01+0.12*(1.-a));
        svgr!(<text x="540" y={y} opacity={a} font-size={size} fill={PAPER} font-family="Antonio" font-weight="700" text-anchor="middle" letter-spacing={-0.034*size}>{line.as_str()}</text>)
    }).collect::<Vec<_>>();
    svgr!(<g>{labels}</g>)
}

impl Video for Cut {
    const WIDTH: usize = 1080;
    const HEIGHT: usize = 1920;
    const FPS: usize = 30;
    fn duration(&self) -> Duration<'_> {
        Duration::Frames(self.frames)
    }
    fn audio(&self) -> AudioMap<'_> {
        let mut a = vec![
            AudioTrack::new("voice.wav", Second(0.)..Eof)
                .voice()
                .highpass(75.)
                .normalize_lufs(-19.)
                .compress(Compressor {
                    threshold_db: -21.,
                    attack: 0.003,
                    ..Default::default()
                })
                .normalize_lufs(-14.3),
        ];
        if self.music {
            a.push(
                AudioTrack::new("music.wav", Second(0.)..Eof)
                    .normalize_lufs(-25.)
                    .fade_in(0.32)
                    .fade_out(0.85),
            );
        }
        for shot in &self.shots {
            if let Some(sound) = &shot.sound {
                let lead = if shot.kind == "chapter" { -0.32 } else { 0.05 };
                a.push(
                    AudioTrack::new(sound, Second((shot.at + lead).max(0.))..Eof)
                        .normalize_lufs(-30.),
                );
            }
        }
        a.into()
    }
    fn render_frame<'a>(&'a self, frame: Frame, ctx: &FFramesContext<'a, '_>) -> Svgr<'a> {
        let now = frame.index as f32 / 30.;
        let i = self
            .shots
            .partition_point(|s| s.at <= now)
            .saturating_sub(1);
        let s = &self.shots[i];
        let t = now - s.at;
        let end = self
            .shots
            .get(i + 1)
            .map_or(self.frames as f32 / 30., |x| x.at);
        let p = ramp(now, s.at, end - s.at);
        let camera = s.clip.as_deref() == Some("camera.mp4");
        let light = matches!(s.kind.as_str(), "stat" | "quote" | "flow");
        let bg = if let Some(file) = s.clip.as_deref() {
            // Working copies are 1080x1920, including the shot's exact running time.
            let scale = if camera { 1. } else { 1. + 0.065 * p };
            footage(
                ctx,
                &frame,
                file,
                if camera { now } else { t },
                scale,
                960.,
                if camera { 0.09 } else { 0.18 },
            )
        } else {
            stage(ctx, light)
        };
        let art = match s.kind.as_str() {
            "stat" if s.population.is_some() => {
                let [selected, total] = s.population.unwrap();
                let cols = ((total as f32 * 1.6).sqrt().ceil() as usize).max(10);
                let chart = Population {
                    total,
                    selected,
                    columns: cols,
                }
                .draw(ease(p, 0., 0.53), 1035., 810., INK);
                let size = (1350. / s.focus.chars().count() as f32).min(306.);
                let number = title(&s.focus, 652., size, INK, ease(t, -0.06, 0.36));
                let text = words(s, t - 0.2, 845., INK);
                svgr!(<g>{number}{text}{chart}</g>)
            }
            "cta" => {
                let heading = title("Comment", 784., 81., WHITE, ease(t, 0., 0.29));
                let word = title(
                    &s.focus,
                    1040.,
                    (1440. / s.focus.chars().count() as f32).min(235.),
                    WHITE,
                    ease(t, 0.22, 0.38),
                );
                let rule = marker(158., 1101., 764., 2., ease(t, 0.34, 0.44), WHITE);
                svgr!(<g>{heading}{word}{rule}</g>)
            }
            "stat" => {
                let size = (1280. / s.focus.chars().count() as f32).min(326.);
                let numeral = title(&s.focus, 812., size, INK, ease(t, -0.08, 0.46));
                let line = marker(304., 919., 472., 3., ease(t, 0.15, 0.57), INK);
                let rest = words(s, t - 0.2, 1166., INK);
                svgr!(<g>{numeral}{line}{rest}</g>)
            }
            "chapter" => {
                let center = if camera { 1210. } else { 928. };
                let n = s.lines.len() as f32;
                let width = s.lines.iter().map(|l| l.chars().count()).max().unwrap_or(1) as f32;
                let size = (1420. / width).min(145.).min(432. / n);
                let num = title(
                    &s.focus,
                    center - size * n * 0.5 - 46.,
                    54.,
                    GOLD,
                    ease(t, -0.08, 0.24),
                );
                let labels = s
                    .lines
                    .iter()
                    .enumerate()
                    .map(|(j, line)| {
                        let y = center + size * (0.3 + (j as f32 - (n - 1.) / 2.) * 1.03);
                        serif(line, y, size, PAPER, ease(t, 0.04 + j as f32 * 0.055, 0.25))
                    })
                    .collect::<Vec<_>>();
                svgr!(<g>{num}{labels}</g>)
            }
            "flow" => {
                let a = node(&s.focus, 540., 727., 790., ease(t, 0., 0.31), false);
                let b = node(&s.lines[0], 540., 1180., 790., ease(p, 0.41, 0.22), true);
                let edge = wire((540., 786.), (540., 1121.), ramp(p, 0.12, 0.42), INK);
                svgr!(<g>{edge}{a}{b}</g>)
            }
            "terminal" => {
                let row = |i| s.lines.get(i).map_or("", String::as_str);
                terminal(
                    "Terminal",
                    &s.focus,
                    [row(0), row(1), row(2)],
                    t,
                    0.45,
                    None,
                )
            }
            "quote" if s.focus == "list" => {
                let n = s.lines.len() as f32;
                let labels = s
                    .lines
                    .iter()
                    .enumerate()
                    .map(|(j, line)| {
                        let y = 960. + (j as f32 - (n - 1.) / 2.) * 164.;
                        let size = (1380. / line.chars().count() as f32).min(104.);
                        let word = title(
                            line,
                            y + size * 0.3,
                            size,
                            INK,
                            ease(p, 0.07 + j as f32 * 0.68 / n, 0.12),
                        );
                        let rule = marker(
                            150.,
                            y + 82.,
                            780.,
                            1.,
                            ease(p, j as f32 * 0.68 / n, 0.19),
                            INK,
                        );
                        svgr!(<g>{word}{rule}</g>)
                    })
                    .collect::<Vec<_>>();
                svgr!(<g>{labels}</g>)
            }
            "quote" if !s.focus.is_empty() && s.focus != "excerpt" => {
                let size = (1410.
                    / s.lines.iter().map(|l| l.chars().count()).max().unwrap_or(1) as f32)
                    .min(77.);
                let h = 160. + size * 1.32 * s.lines.len() as f32;
                let lines=s.lines.iter().enumerate().map(|(j,line)|{
                    let y = 100.+size*(0.73+j as f32*1.32);
                    let w = if (s.focus=="?" && j+1==s.lines.len()) || line.contains(&s.focus){(line.chars().count() as f32*size*0.45).min(840.)*ease(p,0.35,0.42)}else{0.};
                    svgr!(<g><rect fill="#ffe29a" x="115" y={y-size*0.78} width={w} height={size}/><text fill={INK} x="125" y={y} font-family="Georgia" font-style="italic" font-size={size} letter-spacing={-0.037*size}>{line.as_str()}</text></g>)
                }).collect::<Vec<_>>();
                browser(
                    if s.focus == "?" { "Question" } else { &s.focus },
                    910. - h / 2.,
                    h,
                    svgr!(<g>{lines}</g>),
                )
            }
            "quote" => {
                let top = title("“", 636., 229., INK, ease(t, -0.1, 0.32));
                let text = words(s, t, 961., INK);
                let line = marker(244., 1300., 592., 4., ease(p, 0.23, 0.5), INK);
                svgr!(<g>{top}{text}{line}</g>)
            }
            "title" => {
                let main = headline(s, t, if camera { 1080. } else { 880. });
                let sub = caption(s, t);
                let reveal = s
                    .captions
                    .iter()
                    .find(|c| {
                        !s.focus.is_empty()
                            && c.text
                                .contains(s.focus.split_whitespace().next().unwrap_or(""))
                    })
                    .map_or(3.1, |c| c.at);
                let alpha = 1. - ramp(t, reveal.min(3.12), 0.14);
                let payoff = serif(
                    &s.focus,
                    if camera { 1110. } else { 929. },
                    156.,
                    GOLD,
                    if s.focus.is_empty() {
                        0.
                    } else {
                        ease(t, reveal, 0.22)
                    },
                );
                svgr!(<g><g opacity={alpha}>{main}</g>{payoff}{sub}</g>)
            }
            _ => caption(s, t),
        };
        let art = push(
            art,
            if camera || matches!(s.kind.as_str(), "chapter" | "title" | "caption") {
                1.
            } else {
                0.965 + 0.057 * p
            },
            (540., 960.),
        );
        let fade = ramp(now, self.frames as f32 / 30. - 0.24, 0.24);
        finish(
            ctx,
            frame.index,
            svgr!(<g>{bg}{art}<rect width="1080" height="1920" fill={INK} opacity={fade}/></g>),
        )
    }
}
fn main() -> std::process::ExitCode {
    let cut: Cut = serde_json::from_slice(&std::fs::read("cut.json").expect("missing cut.json"))
        .expect("invalid timed reel");
    output::run(&cut)
}
