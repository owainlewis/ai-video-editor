//! One worked example, seen from several distances. Positions are shared
//! between the portrait proof and the top of the recorded split.
use super::*;
use sequences::fit;

#[derive(Deserialize)]
pub(super) struct Example {
    view: String,
    #[serde(default)]
    anchor: String,
    #[serde(default)]
    lines: Vec<String>,
    #[serde(default)]
    points: Vec<f32>,
    #[serde(default)]
    join: String,
    range: Option<[f32; 2]>,
    copy: Option<[String; 2]>,
    step: Option<usize>,
    pub(super) cue: f32,
}
use style::line;
use style::{GOLD, INK, PAPER, card, diagram, title};
const RED: &str = "#993321";

fn serif<'a>(s: &'a str, y: f32, max: f32, ink: &'static str) -> Svgr<'a> {
    let z = fit(s, max, 927.);
    svgr!(<text x="540" y={y} font-family={style::SERIF} font-style="italic" font-size={z} text-anchor="middle" letter-spacing={-0.048*z} fill={ink}>{s}</text>)
}
fn tag(s: &'static str, y: f32, ink: &'static str) -> Svgr<'static> {
    svgr!(<text x="540" y={y} font-family={style::SANS} font-size="34" text-anchor="middle" letter-spacing="3" fill={ink}>{s}</text>)
}

// Each bar spans start to delivery. The sand-coloured segment of the
// longest task is its time waiting in review, included in the total.
const WEEK: [(&str, usize, usize); 3] = [("Search", 0, 2), ("Billing", 0, 4), ("Export", 1, 3)];
fn calendar(view: &str, step: usize, t: f32, p: f32) -> Svgr<'static> {
    let wait = view == "wait";
    let avg = view == "average";

    let avg_days = WEEK.iter().map(|r| r.2).sum::<usize>() / WEEK.len();
    let active = wait || step == 1;
    let title = serif(
        if wait {
            "Waiting for review"
        } else if step == 1 {
            "This week’s releases"
        } else {
            "One week"
        },
        293.,
        102.,
        INK,
    );
    let key = tag("EXAMPLE  /  ENGINEERING", 148., INK);
    let grid=["M","T","W","T","F"].iter().enumerate().map(|(i,day)|{
        let x=382+i*132;
        svgr!(<g><text x={x} y="400" font-family={style::SANS} font-size="36" text-anchor="middle" fill={INK}>{*day}</text>
          <path d={format!("M{x} 432v334")} stroke={INK} stroke-width="2" opacity="0.19"/></g>)
    }).collect::<Vec<_>>();
    let rows=WEEK.iter().enumerate().map(|(i,&(name,start,days))|{
        let y=490+i*110;
        let x=382+start*132;
        let enter=if active{1.}else{ease(t,0.1+i as f32*0.2,0.72)};
        let end=x as f32+132.*days as f32*enter;
        let focus=wait && i==1;
        let alpha=if wait&&!focus{1.-0.76*p}else{1.};
        let done=if step==1 {ease(t,0.42+i as f32*0.48,0.33)}else{0.};
        let highlight=if focus{svgr!(<path d={format!("M514 {y}h{}",264.*p)} stroke={RED} stroke-width="37"/>)}else{svgr!(<g/>)};
        svgr!(<g opacity={alpha}>
          <text x="70" y={y+16} font-family={style::SANS} font-weight="700" letter-spacing="-2" font-size="51" fill={INK}>{name}</text>
          <path d={format!("M{x} {y}H{end}")} stroke={INK} stroke-width="37" stroke-linecap="round"/>
          {highlight}
          <circle cx={end} cy={y} r={18.+20.*done} fill={INK}/>
          <path d={format!("M{} {y}l10 11 20 -24",end-14.)} fill="none" stroke={PAPER} stroke-width="6" opacity={done}/>
        </g>)
    }).collect::<Vec<_>>();
    let metric = if wait { "2 days in review" } else { "" };
    let z = fit(metric, 86., 924.);
    if avg {
        let duration = serif("days to ship", 852., 88., PAPER);
        return svgr!(<g>
         <rect x="-50" y="-1100" width="1180" height="3200" fill={INK}/>
         <text x="540" y="212" font-family={style::SANS} font-size="37" text-anchor="middle" letter-spacing="4" fill={PAPER}>"EXAMPLE  /  AVERAGE"</text>
         <text x="540" y="385" font-family={style::SANS} font-size="66" letter-spacing="-2" text-anchor="middle" fill={PAPER}>{format!("( {} + {} + {} ) ÷ {}", WEEK[0].2,WEEK[1].2,WEEK[2].2,WEEK.len())}</text>
         <text x="540" y={721.+38.*(1.-p)} opacity={p} font-family={style::SANS} font-weight="700" font-size="340" text-anchor="middle" fill={GOLD}>{avg_days.to_string()}</text>
         <g opacity={p}>{duration}</g></g>);
    }
    svgr!(<g>{key}{title}{grid}{rows}
      <text x="540" y={920.+28.*(1.-p)} opacity={p} text-anchor="middle" font-family={style::SANS} font-weight="700" font-size={z} letter-spacing={-z*0.04} fill={RED}>{metric}</text>
    </g>)
}

fn tally(t: f32, len: f32) -> Svgr<'static> {
    let key = tag("EXAMPLE  /  ONE WEEK", 165., PAPER);
    let label = serif("projects shipped", 870., 111., PAPER);
    let n = WEEK.len();
    let counter = (1. + ramp(t, 0., len * 0.44) * n as f32)
        .floor()
        .min(n as f32) as usize;
    let figures=WEEK.iter().enumerate().map(|(i,&(name,_,days))|{
        let a=ease(t,len*0.44*i as f32/n as f32,0.23);
        let y=411+i*113;
        svgr!(<g opacity={a}>
        <text x="513" y={y} font-size="51" font-family={style::SANS} letter-spacing="-2" fill={PAPER}>{name}</text>
        <text x="960" y={y} font-size="51" font-family={style::SANS} text-anchor="end" fill={GOLD}>{format!("{days}d")}</text></g>)
    }).collect::<Vec<_>>();
    svgr!(<g>{key}<text x="270" y="677" text-anchor="middle" font-family={style::SANS} font-size="453" font-weight="700" fill={PAPER}>{counter.to_string()}</text>{figures}{label}</g>)
}

fn thread(step: usize, t: f32, len: f32) -> Svgr<'static> {
    let key = tag("EXAMPLE  /  ONE TASK", 146., PAPER);
    let messages = [
        "Send me a report.",
        "Which projects?",
        "Only the late ones.",
        "When do you need it?",
        "Every Friday.",
    ];
    let bubbles=messages.into_iter().enumerate().map(|(i,line)|{
        let own=i%2==0;
        let w=fit(line,53.,710.)*line.len() as f32*0.52+87.;
        let x=if own{974.-w}else{106.};
        let y=249.+143.*i as f32;
        let born=i.div_ceil(2);
        let a=if born<step {1.}else if born==step{ease(t,if own&&i>0{len*0.5}else{0.04},0.37)}else{0.};
        svgr!(<g transform={format!("translate({x} {})",y+46.*(1.-a))} opacity={a}>
          <rect width={w} height="111" rx="51" fill={if own{PAPER}else{"#303136"}}/>
          <text x={w/2.} y="72" font-family={style::SANS} text-anchor="middle" letter-spacing="-1.5" font-size="50" fill={if own{INK}else{PAPER}}>{line}</text>
        </g>)
    }).collect::<Vec<_>>();
    svgr!(<g>{key}{bubbles}</g>)
}

fn brief(view: &str, step: usize, t: f32, p: f32) -> Svgr<'static> {
    let send = view == "send";
    let repeat = view == "repeat";
    let copies=(1..=2).rev().map(|i|{
        let q=if repeat{ease(t,0.2*i as f32,0.64)}else{0.};
        svgr!(<rect transform={format!("rotate({} 540 670)",-8.*i as f32*q)} x="158" y="208" width="764" height="700" fill="#dfdacf" stroke={INK} stroke-width="2" opacity={q}/>)
    }).collect::<Vec<_>>();
    let headline = serif("Friday report", 425., 93., INK);
    let rows=[("When","Every Friday"),("Scope","Late projects"),("Output","Send a report")].into_iter().enumerate().map(|(i,(k,v))|{
        let y=560+i*100;
        let a=if send||repeat {1.}else if step==0 {0.}else{ease(t,i as f32*0.24,0.33)};
        svgr!(<g><text x="222" y={y} font-size="40" font-family={style::SANS} fill="#635b4f">{k}</text>
         <text x="454" y={y} font-size="52" letter-spacing="-1.8" font-family={style::SANS} fill={INK} opacity={a}>{v}</text>
         <g opacity={1.-a}><circle cx="476" cy={y-12} r="6"/><circle cx="498" cy={y-12} r="6"/><circle cx="520" cy={y-12} r="6"/></g></g>)
    }).collect::<Vec<_>>();
    let move_up = if send { p } else { 0. };
    let tilt = if repeat {
        3. * p
    } else if step == 0 && !send {
        5. * (1. - ease(t, -0.15, 0.6))
    } else {
        0.
    };
    let page = svgr!(<g transform={format!("rotate({tilt} 540 565)")}>
       <rect x="158" y="208" width="764" height="700" fill={PAPER} stroke={INK} stroke-width="2"/>
       <text x="222" y="301" font-size="33" font-family={style::SANS} letter-spacing="3" fill={RED}>"EXAMPLE   /   TASK BRIEF"</text>
       {headline}{rows}
    </g>);
    let page = push(page, 1. - 0.41 * move_up, (540., 120.));
    let target = tag("HAND OFF TO AGENT", 926., GOLD);
    svgr!(<g>{copies}{page}<g opacity={move_up}><path d="M540 680v118l-25 -25m25 25l25 -25" stroke={GOLD} fill="none" stroke-width="6"/>{target}</g></g>)
}

fn orbit(t: f32, len: f32) -> Svgr<'static> {
    let head = serif("Daily review", 568., 64., PAPER);
    let loops=["01  Plan","02  Review","03  Improve"].into_iter().enumerate().map(|(i,s)|{
        let theta=std::f32::consts::TAU*(i as f32/3.+0.08*ramp(t,0.,len))-1.85;
        let (x,y)=(540.+324.*theta.cos(),540.+324.*theta.sin());
        let a=ease(t,i as f32*0.32,0.39);
        svgr!(<g opacity={a} transform={format!("translate({x} {y})")}>
          <rect x="-159" y="-46" width="318" height="92" rx="46" fill={PAPER}/>
          <text y="14" font-family={style::SANS} font-size="39" text-anchor="middle" fill={INK}>{s}</text>
        </g>)
    }).collect::<Vec<_>>();
    svgr!(<g><circle cx="540" cy="540" r="324" fill="none" stroke={PAPER} stroke-width="3" opacity="0.64"/>{head}{loops}</g>)
}

fn triage(view: &str, t: f32, p: f32) -> Svgr<'static> {
    let sort = view == "sort";
    let route = view == "route";
    let check = view == "check";
    let ink = if sort || check { PAPER } else { INK };
    let top = tag(
        if sort {
            "01  /  EXAMPLE"
        } else if check {
            "03  /  EXAMPLE"
        } else {
            "02  /  EXAMPLE"
        },
        135.,
        ink,
    );
    let head = serif(
        if sort {
            "Set priorities"
        } else if check {
            "Quality check"
        } else {
            if route {
                "Needs review?"
            } else {
                "Open changes"
            }
        },
        300.,
        108.,
        ink,
    );
    let rows = if sort {
        [
            ("Update docs", "P2"),
            ("Fix checkout", "P0"),
            ("Test exports", "P1"),
        ]
    } else if check {
        [
            ("Checkout", "Test"),
            ("Exports", "Test"),
            ("Docs", "Review"),
        ]
    } else {
        [
            ("Checkout", "Review"),
            ("Exports", "Review"),
            ("Docs typo", "Low risk"),
        ]
    };
    let list=rows.into_iter().enumerate().map(|(i,(label,state))|{
        let a=if route{1.}else{ease(t,i as f32*0.14,0.4)};
        let to=if sort{(i+2)%3}else{i};
        let y=382.+170.*(i as f32+(to as f32-i as f32)*p);
        let x=92.+(1.-a)*86.+if sort&&i==0{p*(1.-p)*300.}else{0.};
        let hot=sort&&i==1&&p>0.3;
        let close=route&&i==2&&p>0.44;
        let badge=if close{"Closed"}else{state};
        let shade=if hot{GOLD}else if sort||check{PAPER}else{INK};
        let text=if sort||check{INK}else{PAPER};
        let alpha=if close{0.71}else if route && i!=2{0.9-0.44*p}else{a};
        svgr!(<g transform={format!("translate({x} {y})")} opacity={alpha}>
          <rect width="896" height="149" rx="17" fill={shade}/>
          <circle cx="66" cy="75" r="16" stroke-width="5" fill={if hot||close{text}else{shade}} stroke={text}/>
          <text x="117" y="95" font-family={style::SANS} font-weight="700" font-size="56" letter-spacing="-2.4" fill={text}>{label}</text>
          <text x="849" y="90" font-family={style::SANS} font-size="41" text-anchor="end" fill={if route&&!close{GOLD}else{text}}>{badge}</text>
        </g>)
    }).collect::<Vec<_>>();
    svgr!(<g>{top}{head}{list}</g>)
}

impl Example {
    fn badge<'a>(
        &'a self,
        s: &'a Shot,
        ctx: &FFramesContext<'a, '_>,
        y: f32,
        scale: f32,
    ) -> Svgr<'a> {
        let Some(subject) = s.subjects.iter().find(|v| !v.mark.is_empty()) else {
            return svgr!(<g/>);
        };
        let key = subject.mark.as_str();
        let wide = matches!(
            key,
            "anthropic.png" | "deepseek.png" | "grok.png" | "nvidia.png"
        );
        let w = if wide { 420. } else { 156. };
        let logo = mark(ctx, key, 540., y, if wide { w - 67. } else { w - 46. });
        let bg = if matches!(key, "nvidia.png" | "grok.png" | "opencode.png") {
            INK
        } else {
            PAPER
        };
        let tile = svgr!(<g><rect x={540.-w/2.} y={y-78.} width={w} height="156" rx="39" fill={bg} stroke="#a9aaa4" stroke-opacity="0.4" stroke-width="2"/>{logo}</g>);
        push(tile, scale, (540., y))
    }

    fn cover<'a>(&'a self, s: &'a Shot, ctx: &FFramesContext<'a, '_>, t: f32) -> Svgr<'a> {
        let Some([first, last]) = &self.copy else {
            return svgr!(<g/>);
        };
        let a = ease(t, -0.10, title::ENTER);
        let b = ease(t, 0.06, 0.40);
        let logo = self.badge(s, ctx, 298., 0.86 + 0.23 * a);
        let has_logo = s.subjects.iter().any(|v| !v.mark.is_empty());
        let z = title::SIZE
            .min(title::MEASURE / detail::width(first, title::TRACK).max(1.))
            .min(title::MEASURE / detail::width(last, title::TRACK).max(1.));
        let y = 559. + if has_logo { 70. } else { 0. } + if last.is_empty() { z * 0.5 } else { 0. };
        svgr!(<g>{logo}<g font-family={style::SANS} font-weight="700" text-anchor="middle" font-size={z} letter-spacing={title::TRACK*z} fill={PAPER}>
          <text x="540" y={y-z*0.2+38.*(1.-a)}>{first.as_str()}</text>
          <text x="540" y={y+z*(title::LEADING-0.2)+55.*(1.-b)} opacity={b}>{last.as_str()}</text></g></g>)
    }

    // Use the same physical mark on the title, then on the working diagram.
    // Lines are literal transcript spans, never generated product claims.
    fn map<'a>(&'a self, s: &'a Shot, ctx: &FFramesContext<'a, '_>, t: f32, len: f32) -> Svgr<'a> {
        let relation = self.view == "relation";
        let focus = self.view == "focus";
        let n = self.lines.len();
        let cue = |i: usize| self.points.get(i).copied().unwrap_or(self.cue);
        let appear = |i: usize| {
            let at = cue(i);
            ease(t, at, reveal_duration(at, len, diagram::ENTER))
        };
        let badge = self.badge(
            s,
            ctx,
            if relation { 177. } else { 282. },
            if relation { 0.66 } else { 0.88 },
        );
        if focus {
            let text = self.lines.first().map_or("", String::as_str);
            let z = fit(text, 126., 895.);
            let amount = appear(0);
            let spot = svgr!(<text x="540" y={635.+z*0.33} font-family={style::SANS} font-weight="700" font-size={z} letter-spacing={-z*0.05} text-anchor="middle" fill={PAPER}>{text}</text>);
            let spot = push(spot, 0.93 + 0.07 * amount, (540., 635.));
            return svgr!(<g>{badge}<path opacity={if s.subjects.iter().any(|v|!v.mark.is_empty()){1.}else{0.}} d={format!("M540 375 v{}",140.*ease(t,0.,0.45))} stroke="#eee9dc" stroke-width="3" fill="none"/>{spot}</g>);
        }
        if relation && n == 3 {
            let first = &self.lines[0];
            let last = &self.lines[2];
            let a = appear(1);
            let b = appear(2);
            let z = fit(first, 98., 828.).min(fit(last, 98., 828.));
            let verb = serif(&self.lines[1], 610., 75., GOLD);
            return svgr!(<g>{badge}
              <g fill={PAPER} font-family={style::SANS} font-weight="700" font-size={z} letter-spacing={-0.05*z} text-anchor="middle">
                <text x="540" y={348.+z*0.35}>{first.as_str()}</text>
                <text x="540" y={854.+z*0.35+20.*(1.-b)} opacity={b}>{last.as_str()}</text>
              </g>
              <path d={format!("M540 435 v{} M540 660 v{}",72.*a,83.*b)} fill="none" stroke-width="3" stroke={GOLD}/>
              <circle cx="540" cy={435.+72.*a} r="7" fill={GOLD}/>
              <circle cx="540" cy={660.+83.*b} r="7" fill={GOLD} opacity={a}/>
              <g opacity={a}>{verb}</g></g>);
        }
        let stride = if n > 3 { 161. } else { 193. };
        let start = 595. - stride * (n.saturating_sub(1) as f32) * 0.5;
        let z = self
            .lines
            .iter()
            .map(|s| fit(s, diagram::LABEL, 583.))
            .fold(diagram::LABEL, f32::min);
        let rows=self.lines.iter().enumerate().map(|(i,label)|{
           let a=if i==0{1.}else{appear(i)};
           let y=start+stride*i as f32;
           let active=i+1==n || t<cue(i+1);
           let dim=if active{1.}else{0.61};
           let wires=lines::connector([119.,264.,224.,365.],[595.,595.,y,y],ease(t,cue(i),0.48));
           svgr!(<g opacity={a*dim}>
             {wires}
             <circle cx="365" cy={y} r="8" fill={if active{line::ACCENT}else{PAPER}}/>
             <text x={404.+26.*(1.-a)} y={y+z*0.34} font-family={style::SANS} letter-spacing={z*diagram::TRACK} font-weight="700" font-size={z} fill={PAPER}>{label.as_str()}</text>
           </g>)
        }).collect::<Vec<_>>();
        let head = self.badge(s, ctx, 151., 0.65);
        svgr!(<g>{head}{rows}<circle cx="119" cy="595" r="61" fill={line::SURFACE} stroke={line::BORDER} stroke-width="3"/><text x="119" y="608" font-family={style::SERIF} font-style="italic" font-size="43" fill={PAPER} text-anchor="middle">{self.join.as_str()}</text></g>)
    }

    // Keep the selection stationary. Retiming changes the incoming rows,
    // never the focal point. Use the actual caption groups of this read.
    fn selection<'a>(&'a self, s: &'a Shot, ctx: &FFramesContext<'a, '_>, t: f32) -> Svgr<'a> {
        let badge = self.badge(s, ctx, 153., 0.66);
        let phase: f32 = s
            .captions
            .windows(2)
            .map(|pair| {
                let at = pair[1].at;
                let duration = (at - pair[0].at).clamp(0.01, 0.24);
                ease(t, at - duration * 0.5, duration)
            })
            .sum();
        let z = s
            .captions
            .iter()
            .map(|c| fit(&c.text, 79., 768.))
            .fold(79., f32::min);
        // Clip a second pass of the same glyphs inside the highlight.
        // A glyph that crosses the edge stays legible on both surfaces.
        let rows = || {
            s.captions.iter().enumerate().filter_map(|(i,c)|{
            let d = i as f32 - phase;
            if d.abs() >= 2.4 { return None; }
            let y = 563. + 145.*d;
            let opacity = (1.-d.abs()/2.4).max(0.).powi(2);
            Some(svgr!(<text x="183" y={y+0.34*z} opacity={opacity}>{c.text.as_str()}</text>))
        }).collect::<Vec<_>>()
        };
        let light = rows();
        let dark = rows();
        let outline = lines::selection(
            [85., 498., 910., 130.],
            1.,
            ease(t, 0., style::selection::SNAP),
        );
        svgr!(<g>{badge}
          <defs><clipPath id="selection"><rect x="85" y="498" width="910" height="130"/></clipPath></defs>
          <g font-family={style::SANS} font-weight="700" font-size={z} letter-spacing={z*diagram::TRACK}>
            <g fill={PAPER}>{light}</g>
            <rect x="85" y="498" width="910" height="130" fill={PAPER}/>
            <g fill={INK} clip-path="url(#selection)">{dark}</g>
          </g>
          <circle cx="134" cy="563" r="11" fill={INK}/>{outline}
        </g>)
    }

    fn interval(&self, t: f32, len: f32) -> Svgr<'_> {
        let [lo, hi] = self.range.unwrap_or_default();
        let p = ease(t, self.cue, reveal_duration(self.cue, len, 0.5));
        let z = fit(&self.anchor, 108., 914.);
        let dots=(0..100).map(|i|{
          let x=148.+87.*(i%10) as f32;
          let y=430.+51.*(i/10) as f32;
          let a=ease(p,i as f32/180.,0.38);
          let idx=i as f32;
          let shade=if p*a<0.1{"#41413d"}else if idx<lo{GOLD}else if idx<hi{PAPER}else{"#41413d"};
          svgr!(<rect x={x-31.} y={y-14.} width="62" height="28" rx="6" fill={shade} opacity={0.22+0.78*a}/>)
        }).collect::<Vec<_>>();
        svgr!(<g>{dots}<text x="540" y="312" opacity={p} font-family={style::SANS} font-weight="700" letter-spacing={-z*0.055} font-size={z} fill={PAPER} text-anchor="middle">{self.anchor.as_str()}</text></g>)
    }
    // Reveal members of a set only when they are spoken. Vertical positions
    // stay fixed through a run of actions, including on a subsequent take.
    fn diagram(&self, t: f32, len: f32) -> Svgr<'_> {
        let steps = self.view == "steps";
        let active = self.step.unwrap_or(0);
        let n = self.lines.len();
        let stride = if n == 4 { 173. } else { 208. };
        let first = 563. - stride * (n.saturating_sub(1) as f32) * 0.5;
        let z = self
            .lines
            .iter()
            .map(|s| fit(s, 77., 737.))
            .fold(77., f32::min);
        let rows=self.lines.iter().enumerate().map(|(i,s)|{
            let y=first+i as f32*stride;
            let at=if steps{self.cue}else{self.points.get(i).copied().unwrap_or(0.)};
            let a=if i==0 || (steps && i<active){1.}else if steps && i>active{0.}else{ease(t,at,reveal_duration(at,len,0.36))};
            let ink=if steps{PAPER}else{INK};
            let accent=if steps{GOLD}else{"#235b4c"};
            let age=if steps && active>i {0.55} else {1.};
            let r=if steps{39.}else{12.};
            let stem=if i>0 && steps{stride-2.*r-14.}else{0.};
            let marker=if steps{
                svgr!(<text x="145" y={y+14.} font-family={style::SANS} font-weight="700" font-size="40" fill={INK} text-anchor="middle">{(i+1).to_string()}</text>)
            }else{svgr!(<g/>)};
            svgr!(<g opacity={a*age}>
              <path d={format!("M145 {} v{}",y-r-7.-stem,stem*a)} fill="none" stroke={accent} stroke-width="4"/>
              <circle cx="145" cy={y} r={r*a} fill={accent}/>{marker}
              <text x={230.+(1.-a)*38.} y={y+z*0.34} font-family={style::SANS} font-weight="700" font-size={z} letter-spacing={-z*0.05} fill={ink}>{s.as_str()}</text>
            </g>)
        }).collect::<Vec<_>>();
        let tracery = if steps {
            svgr!(<g/>)
        } else {
            let r = 158.;
            let lines=(0..n).map(|i|{
                let at=self.points.get(i).copied().unwrap_or(0.);
                let a=ease(t,at,reveal_duration(at,len,0.4));
                let y=first+i as f32*stride;
                svgr!(<path d={format!("M95 563 C95 {y} 95 {y} 145 {y}")} fill="none" opacity={a} stroke="#235b4c" stroke-width="4"/>)
            }).collect::<Vec<_>>();
            svgr!(<g opacity="0.76">{lines}<circle cx="95" cy="563" r={r*0.055} fill="#235b4c"/></g>)
        };
        svgr!(<g>{tracery}{rows}</g>)
    }

    fn excerpt(&self, t: f32, len: f32) -> Svgr<'_> {
        let text = self.lines.first().map_or("", String::as_str);
        let mut rows: Vec<&str> = Vec::new();
        let mut rest = text;
        while !rest.is_empty() {
            let mut end = rest.len();
            if detail::width(rest, card::TRACK) > 12.5 {
                if let Some((ix, _)) = rest
                    .match_indices(' ')
                    .take_while(|(j, _)| detail::width(&rest[..*j], card::TRACK) <= 12.5)
                    .last()
                {
                    end = ix;
                }
            }
            rows.push(&rest[..end]);
            rest = rest[end..].trim_start();
        }
        let mut z = (456. / rows.len().max(1) as f32).min(card::SIZE);
        for row in &rows {
            z = z.min((card::WIDTH - 2. * card::PAD) / detail::width(row, card::TRACK).max(1.));
        }
        let h = z * 1.2;
        let top = 561. - rows.len() as f32 * h / 2.;
        let start = text.find(&self.anchor).unwrap_or(text.len());
        let end = start + self.anchor.len();
        let p = ease(t, self.cue, reveal_duration(self.cue, len, card::REVEAL));
        let words=rows.iter().enumerate().map(|(i,&line)|{
            let y=top+i as f32*h;
            let offset=line.as_ptr() as usize-text.as_ptr() as usize;
            let a=start.saturating_sub(offset).min(line.len());
            let b=end.saturating_sub(offset).min(line.len());
            let block=if b>a {
                let x=540.-card::WIDTH/2.+card::PAD-6.+z*detail::width(&line[..a],card::TRACK);
                let w=z*detail::width(&line[a..b],card::TRACK)+11.;
                svgr!(<rect x={x} y={y} width={w*p} height={h*0.94} rx="4" fill={style::MARKER} opacity="0.28"/>)
            }else{svgr!(<g/>)};
            let arrive=ease(t,-0.1+0.066*i as f32,0.28);
            svgr!(<g opacity={arrive} transform={format!("translate(0 {})",19.*(1.-arrive))}>{block}<text x={540.-card::WIDTH/2.+card::PAD} y={y+z*0.81} font-size={z} font-family={style::SANS} font-weight="700" letter-spacing={z*card::TRACK} fill={PAPER}>{line}</text></g>)
        }).collect::<Vec<_>>();
        let a = ease(t, -0.09, 0.32);
        svgr!(<g transform={format!("translate(0 {})",40.*(1.-a))} opacity={a}>
          <rect x={540.-card::WIDTH/2.} y={top-92.} width={card::WIDTH} height={h*rows.len() as f32+184.} fill={line::SURFACE} stroke={line::BORDER} stroke-width="2" rx={card::RADIUS}/>
          {words}
        </g>)
    }
    pub(super) fn render<'a>(
        &'a self,
        s: &'a Shot,
        ctx: &FFramesContext<'a, '_>,
        frame: &Frame,
        t: f32,
        len: f32,
        now: f32,
    ) -> Svgr<'a> {
        let view = self.view.as_str();
        let step = self.step.unwrap_or(0);
        let p = ease(t, self.cue, reveal_duration(self.cue, len, 0.59));
        let light = matches!(
            view,
            "collection" | "wait" | "calendar" | "changes" | "route"
        );
        let paper = if light { PAPER } else { line::SURFACE };
        let cue = s
            .captions
            .iter()
            .rev()
            .find(|c| c.at <= t)
            .unwrap_or(&s.captions[0]);
        let quiet = view == "bridge"
            && matches!(
                cue.text
                    .trim_end_matches([',', '.'])
                    .to_ascii_lowercase()
                    .as_str(),
                "or" | "so" | "and" | "you know" | "um" | "uh" | "i mean"
            );
        let art = match view {
            "bridge" if quiet => svgr!(<g/>),
            "bridge" => {
                let line = cue.text.to_uppercase();
                let size = fit(&line, 111., 942.);
                svgr!(<text x="540" y={562.+32.*(1.-ease(t,cue.at,0.12))} text-anchor="middle" font-size={size} fill={PAPER} font-family={style::SANS} font-weight="700" letter-spacing={-0.043*size}>{line}</text>)
            }
            "collection" | "steps" => self.diagram(t, len),
            "excerpt" => {
                let badge = self.badge(s, ctx, 164., 0.72);
                let paper = self.excerpt(t, len);
                svgr!(<g>{badge}{paper}</g>)
            }
            "selection" => self.selection(s, ctx, t),
            "range" => self.interval(t, len),
            "focus" | "relation" | "branches" => self.map(s, ctx, t, len),
            "cover" => self.cover(s, ctx, t),
            "pause" => serif(
                &cue.text,
                580.,
                96.,
                if cue.at == self.cue { GOLD } else { PAPER },
            ),
            "thread" => thread(step, t, len),
            "brief" | "send" | "repeat" => brief(view, step, t, p),
            "orbit" | "recap" => orbit(t, len),
            "count" => tally(t, len),
            "sort" | "changes" | "route" | "check" => triage(view, t, p),
            _ => calendar(view, step, t, p),
        };
        let split = s.clip.is_some() && !matches!(view, "pause" | "bridge");
        let photo = if let Some(insert) = &s.insert {
            let image = frame
                .video_frame_at(ctx, &insert.file, t.into(), None)
                .unwrap()
                .into_image();
            let h = insert.size[1] as f32;
            if !split && matches!(view, "cover" | "focus") {
                // Put the physical shot below the type, never behind it.
                let y = 1003.;
                let cinema = svgr!(<image href={image.href()} width="1080" height={h} y={y+319.-h*0.5} opacity="0.88"/>);
                let shot = push(cinema, 1. + 0.045 * ramp(t, 0., len), (540., y + 319.));
                svgr!(<g><defs><clipPath id="plate"><rect x="62" y={y} width="956" height="637" rx="18"/></clipPath></defs><g clip-path="url(#plate)">{shot}</g></g>)
            } else {
                let plate =
                    svgr!(<image href={image.href()} width="1080" height={h} opacity="0.4"/>);
                push(
                    plate,
                    (if split { 1128. / h } else { 1. }) + 0.05 * ramp(t, 0., len),
                    (540., 0.),
                )
            }
        } else {
            svgr!(<g/>)
        };
        let presenter = if let Some(file) = s.clip.as_ref().filter(|_| split) {
            let video = frame
                .video_frame_at(ctx, file, now.into(), None)
                .unwrap()
                .into_image();
            let (x, y, w, h) = detail::presenter(true);
            svgr!(<image href={video.href()} x={x} y={y} width={w} height={h}/>)
        } else {
            svgr!(<g/>)
        };
        let sub = if matches!(view, "excerpt" | "selection")
            || (!quiet && matches!(view, "bridge" | "pause"))
        {
            svgr!(<g/>)
        } else {
            detail::subtitle(
                &cue.text,
                &s.text,
                if split {
                    style::caption::SEAM
                } else {
                    style::caption::PORTRAIT
                },
            )
        };
        let grain = ctx.get_image("grain.png").unwrap();
        let art = if matches!(view, "average" | "steps" | "selection") {
            art
        } else {
            push(art, 0.975 + 0.05 * ramp(t, 0., len), (540., 560.))
        };
        svgr!(<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1920" viewBox="0 0 1080 1920">
          <rect width="1080" height="1920" fill={paper}/>{photo}
          <image href={grain.href()} width="1152" height="2016" opacity="0.35"/>
          <g transform={if split{"translate(0 0)"}else if s.insert.is_some() && matches!(view,"cover"|"focus"){"translate(0 100)"}else{"translate(0 360)"}}>{art}</g>
          {presenter}{sub}
        </svg>)
    }
}
