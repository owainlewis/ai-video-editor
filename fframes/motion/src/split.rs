//! Native graphics for a 1080 x 864 panel. The caption rail is composited last.
use crate::{ease, push, ramp};
use fframes::{FFramesContext, Svgr, svgr};

pub const PAPER: &str = "#f5f3ec";
pub const DARK: &str = "#171716";
pub const PEACH: &str = "#ffbf94";
pub const BLUE: &str = "#3365ed";

pub fn rail(text: &str) -> Svgr<'_> {
    svgr!(<g><rect x="0" y="864" width="1080" height="192" fill={PAPER}/>
 <text x="540" y="989" font-family="Helvetica" font-size="78" font-weight="400" letter-spacing="-3" text-anchor="middle" fill={DARK}>{text}</text></g>)
}
pub fn surface<'a>(dark: bool, body: Svgr<'a>) -> Svgr<'a> {
    svgr!(<g><rect width="1080" height="864" fill={if dark{DARK}else{"#e7e5df"}}/>{body}</g>)
}
fn card<'a>(y: f32, h: f32, fill: &str) -> Svgr<'a> {
    let shadows=(0..8).map(|i|{let k=i as f32*3.;
 svgr!(<rect x={72.-k} y={y+14.-k} width={936.+2.*k} height={h+2.*k} rx={34.+k} fill="#211704" opacity="0.012"/>) }).collect::<Vec<_>>();
    svgr!(<g>{shadows}<rect x="72" y={y} width="936" height={h} rx="34" fill={fill.to_string()}/></g>)
}
pub fn rows<'a>(
    lines: &'a [String],
    center: f32,
    max: f32,
    color: &'static str,
    t: f32,
) -> Svgr<'a> {
    let count = lines.len().max(1) as f32;
    let width = lines
        .iter()
        .map(|v| {
            v.chars()
                .map(|c| match c {
                    'M' | 'W' | 'm' | 'w' | '@' => 1.,
                    'i' | 'l' | ' ' | '.' | ',' => 0.32,
                    c if c.is_ascii_lowercase() => 0.61,
                    _ => 0.8,
                })
                .sum::<f32>()
        })
        .fold(1., f32::max);
    let size = max.min(844. / width).min(440. / count);
    let nodes=lines.iter().enumerate().map(|(i,line)|{
 let a=ease(t,0.058*i as f32-0.09,0.29);
 let y=center+size*(0.35+(i as f32-(count-1.)/2.)*1.08)+25.*(1.-a);
 svgr!(<text x="540" y={y} font-size={size} fill={color} font-family="Helvetica" font-weight="700" letter-spacing={-0.045*size} opacity={a} text-anchor="middle">{line.as_str()}</text>)
 }).collect::<Vec<_>>();
    svgr!(<g>{nodes}</g>)
}
pub fn label<'a>(v: &'a str, y: f32, max: f32, color: &'static str) -> Svgr<'a> {
    let size = max.min(1080. / v.chars().count().max(1) as f32);
    svgr!(<text x="540" y={y} font-size={size} font-family="Helvetica" letter-spacing={-0.05*size} font-weight="700" text-anchor="middle" fill={color}>{v}</text>)
}
fn typing(t: f32, duration: f32) -> f32 {
    ramp(t, (duration * 0.09).min(0.1), (duration * 0.58).min(1.65))
}
#[test]
fn command_holds_before_the_cut() {
    for length in [0.12, 0.4, 1., 2., 4.] {
        let remaining = length * 0.6;
        assert_eq!(typing(remaining * 0.75, remaining), 1.);
    }
}
pub fn terminal<'a>(command: &'a str, t: f32, duration: f32) -> Svgr<'a> {
    let a = ease(t, -0.06, 0.34);
    let box_bg = card(151., 562., "#1e1f21");
    let n = command.chars().count().max(1) as f32;
    let size = (794. / (n+0.5)).min(69.);
    let count = (typing(t, duration) * n) as usize;
    let mut typed = command.chars().take(count).collect::<String>();
    if count<n as usize || (t*2.5) as i32%2==0 {typed.push('|');}
    let tr = format!("translate(0 {})", 41. * (1. - a));
    svgr!(<g transform={tr}>{box_bg}
 <circle cx="135" cy="211" r="11" fill="#f96d63"/><circle cx="171" cy="211" r="11" fill="#ffc251"/><circle cx="207" cy="211" r="11" fill="#41c470"/>
 <text x="540" y="224" font-size="35" font-family="Helvetica" fill="#bcbdbb" text-anchor="middle">"Terminal"</text>
 <g font-family="Helvetica" font-size={size}><text x="126" y="492" fill={PEACH}>"›"</text><text x="196" y="492" fill={PAPER}>{typed}</text>
</g></g>)
}
pub fn mark<'a>(ctx: &FFramesContext<'a, '_>, key: &'a str, x: f32, y: f32, w: f32) -> Svgr<'a> {
    if key == "chrome" {
        let tr = format!("translate({x} {y}) scale({})", w / 200.);
        return svgr!(<g transform={tr}><path d="M-86.6 -50 A100 100 0 0 1 90 -43 H0 L-38 22Z" fill="#e94335"/><path d="M90 -43 A100 100 0 0 1 0 100 L38 21 L0 -43Z" fill="#fbbc04"/><path d="M0 100 A100 100 0 0 1 -86.6 -50 L-38 22 H38Z" fill="#34a853"/><circle r="44" fill="#ffffff"/><circle r="36" fill="#2977ea"/></g>);
    }
    if key.is_empty() {
        return svgr!(<g/>);
    }
    let Some(logo) = ctx.get_image(key) else {return svgr!(<g/>)};
    let h = w * match key {
        "anthropic.png" => 0.113,
        "nvidia.png" => 30. / 164.,
        "deepseek.png" => 0.212,
        "grok.png" => 0.375,
        "claude-code.png" => 0.76,
        _ => 1.,
    };
    let mount = if matches!(key, "grok.png" | "opencode.png" | "nvidia.png") {
        svgr!(<rect x={x-w*0.56} y={y-h*0.7} width={w*1.12} height={h*1.4} fill="#141518" rx="12"/>)
    } else {svgr!(<g/>)};
    svgr!(<g>{mount}<image href={logo.href()} x={x-w/2.} y={y-h/2.} width={w} height={h}/></g>)
}
pub fn tool<'a>(
    ctx: &FFramesContext<'a, '_>,
    name: &'a str,
    key: &'a str,
    i: usize,
    count: usize,
    t: f32,
) -> Svgr<'a> {
    let p = ease(t, if i == 0 { -0.18 } else { -0.06 }, 0.29);
    let wide = matches!(key, "anthropic.png" | "deepseek.png" | "grok.png" | "nvidia.png");
    if count == 1 {
        let logo = mark(ctx, key, 540., 324., if wide { 600. } else { 268. });
        let text = label(name, 621., 113., DARK);
        return push(svgr!(<g>{logo}{text}</g>), 0.92 + 0.08 * p, (540., 432.));
    }
    let h = (692. / count as f32).min(198.);
    let y = 432. + (i as f32 - (count - 1) as f32 / 2.) * h;
    let size = (765. / name.chars().count().max(1) as f32).min(69.);
    let bg = card(y - h * 0.42, h * 0.84, "#ffffff");
    let logo = mark(ctx, key, 207., y, if wide { 144. } else { 87. });
    let tr = format!("translate({} 0)", 49. * (1. - p));
    svgr!(<g transform={tr} opacity={p}>{bg}{logo}<text x={if key.is_empty(){150}else{319}} y={y+size*0.34} font-size={size} font-family="Helvetica" font-weight="700" letter-spacing={-0.04*size} fill={DARK}>{name}</text></g>)
}
pub fn flow<'a>(from: &'a str, to: &'a str, t: f32, arrival: f32) -> Svgr<'a> {
    let p = ease(t, (arrival - 0.45).max(0.), 0.47);
    let size = (472. / from.chars().count().max(to.chars().count()).max(1) as f32).min(61.);
    let b = ease(t, arrival - 0.06, 0.25);
    svgr!(<g font-family="Helvetica" font-size={size} text-anchor="middle" font-weight="700">
 <rect x="58" y="313" width="386" height="238" rx="35" fill="#fff"/><text x="251" y={432.+size*0.34} fill={DARK}>{from}</text>
 <path d="M444 432H636" stroke="#b6b6af" stroke-width="4"/><circle cx={452.+176.*p} cy="432" r="14" fill={BLUE}/>
 <g opacity={b}><rect x="636" y="313" width="386" height="238" rx="35" fill={BLUE}/><text x="829" y={432.+size*0.34} fill="#fff">{to}</text></g></g>)
}
pub fn action<'a>(what: &'a str, t: f32, at: f32) -> Svgr<'a> {
    let p = ease(t, (at - 0.45).max(0.), 0.45);
    let press = ramp(t, at, 0.28);
    let tr = format!("translate({} {})", 934. - 222. * p, 728. - 260. * p);
    let text = label(what, 460., 84., "#ffffff");
    let button = push(
        svgr!(<g><rect x="106" y="312" width="868" height="240" rx="118" fill={BLUE}/>{text}</g>),
        1. - 0.045 * (press * std::f32::consts::PI).sin(),
        (540., 432.),
    );
    svgr!(<g>{button}<circle cx="712" cy="468" r={92.*press} opacity={1.-press} fill="none" stroke="#ff8553" stroke-width="7"/>
 <path transform={tr} d="M0 0L10 94L32 72L55 112L74 101L51 61L86 58Z" stroke="#fff" stroke-linejoin="round" stroke-width="8" fill={DARK}/></g>)
}
pub fn excerpt<'a>(heading: &'a str, lines: &'a [String], t: f32) -> Svgr<'a> {
    let bg = card(88., 688., "#fff");
    let head = label(heading, 222., 57., BLUE);
    let body = rows(lines, 490., 79., DARK, t);
    svgr!(<g>{bg}{head}{body}</g>)
}

// In both effects the film is below the fixed caption rail.
pub fn transition<'a>(
    ctx: &FFramesContext<'a, '_>,
    film: Svgr<'a>,
    kind: &str,
    delta: f32,
) -> Svgr<'a> {
    if kind == "burn" && delta.abs() < 0.18 {
        let light = ctx.get_image("burn.png").unwrap();
        let p = ramp(delta, -0.18, 0.36);
        return svgr!(<g>{film}<image href={light.href()} width="2160" height="1920" x={-2160.+3240.*p} y="0" opacity={0.92*(p*std::f32::consts::PI).sin()}/></g>);
    }
    if kind == "glitch" && delta.abs() < 0.068 {
        let i = ((delta + 0.068) * 30.) as usize;
        let x = [-11, 24, -20, 8, 2][i.min(4)];
        let tr = format!("translate({x} 0)");
        let bands=(0..13).map(|j|{
 let y=(137*j+173*i)%1880;
 let w=210+(j*113+i*19)%720;
 svgr!(<rect x={(j*211)%720} y={y} width={w} height={if j%3==0{17}else{4}} fill={if j%2==0{"#00ecea"}else{"#ff3d5a"}} opacity="0.32"/>)
 }).collect::<Vec<_>>();
        return svgr!(<g><rect width="1080" height="1920" fill={DARK}/><g transform={tr}>{film}</g>{bands}</g>);
    }
    film
}
pub fn waveform<'a>(levels: &[f32], frame: usize) -> Svgr<'a> {
    let bars=(0..65).map(|i|{
 let level=levels.get((frame+i).saturating_sub(32)).copied().unwrap_or(0.);
 let h=(13.+382.*level)*(1.-((i as f32-32.)/38.).powi(2));
 svgr!(<rect x={88+i*14} y={432.-h*0.5} width="8" height={h} rx="4" fill={if i<33{PEACH}else{"#686560"}}/>)
 }).collect::<Vec<_>>();
    svgr!(<g>{bars}</g>)
}

// Supplemental evidence is supplied by the editor. Never manufacture a result from narration.
pub fn change<'a>(name: &'a str, before: &'a str, after: &'a str, t: f32, cue: f32) -> Svgr<'a> {
    let p = ease(t, cue, 0.38);
    let width = before.chars().count().max(after.chars().count()).max(1) as f32;
    let size = (1270. / width).min(76.);
    let tr = format!("translate(0 {})", (1. - p) * 28.);
    let bg = card(146., 550., "#242629");
    svgr!(<g>{bg}
      <g font-family="Helvetica">
      <circle cx="159" cy="245" r="16" fill={PEACH}/>
      <text x="205" y="260" font-size="43" fill="#dfded8">{name}</text>
      <g font-size={size}>
        <rect x="73" y="329" width="934" height="138" fill="#442c2c"/>
        <text x="120" y={400.+size*0.34} fill="#ffaea3">"−"</text>
        <text x="195" y={400.+size*0.34} fill="#ffd4cf">{before}</text>
        <g transform={tr} opacity={p}>
        <rect x="73" y="476" width={934.*p} height="138" fill="#1b4033"/>
        <text x="120" y={546.+size*0.34} fill="#92ecb6">"+"</text>
        <text x="195" y={546.+size*0.34} fill="#c5f9ce">{after}</text>
        </g>
      </g></g></g>)
}

pub fn comment<'a>(word: &'a str, t: f32, len: f32) -> Svgr<'a> {
    let n = word.chars().count();
    let count = (n as f32 * typing(t, len.min(2.))) as usize;
    let typed = word.chars().take(count).collect::<String>();
    let send = ease(t, len * 0.7, 0.25);
    let size = (735. / n.max(1) as f32).min(70.);
    let tr = format!("translate({} {})", send * 54., -send * 90.);
    svgr!(<g><rect x="62" y="310" width="956" height="222" rx="111" fill="#fff"/>
      <text x="149" y={420.+size*0.35} font-size={size} font-weight="700" font-family="Helvetica" fill={DARK}>{typed}</text>
      <circle cx="905" cy="421" r="79" fill={BLUE}/>
      <path transform={tr} opacity={1.-send} d="M870 422L905 386L940 422M905 390V456" stroke="white" stroke-width="12" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
      <path opacity={send} d="M870 424L897 450L940 395" stroke="white" stroke-width="12" stroke-linecap="round" fill="none"/></g>)
}
