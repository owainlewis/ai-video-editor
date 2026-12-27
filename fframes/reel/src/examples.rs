//! One worked example, seen from several distances. Positions are shared
//! between the portrait proof and the top of the recorded split.
use super::*;
use sequences::fit;

#[derive(Deserialize)]
pub(super) struct Example {
    view: String,
    copy: Option<[String; 2]>,
    step: Option<usize>,
    pub(super) cue: f32,
}
const INK: &str = "#141518";
const PAPER: &str = "#f5f2e9";
const GOLD: &str = "#ffdc91";
const RED: &str = "#993321";

fn serif<'a>(s: &'a str, y: f32, max: f32, ink: &'static str) -> Svgr<'a> {
    let z = fit(s, max, 927.);
    svgr!(<text x="540" y={y} font-family="Georgia" font-style="italic" font-size={z} text-anchor="middle" letter-spacing={-0.048*z} fill={ink}>{s}</text>)
}
fn tag(s: &'static str, y: f32, ink: &'static str) -> Svgr<'static> {
    svgr!(<text x="540" y={y} font-family="JetBrains Mono" font-size="34" text-anchor="middle" letter-spacing="3" fill={ink}>{s}</text>)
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
        svgr!(<g><text x={x} y="400" font-family="JetBrains Mono" font-size="36" text-anchor="middle" fill={INK}>{*day}</text>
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
          <text x="70" y={y+16} font-family="Inter" font-weight="700" letter-spacing="-2" font-size="51" fill={INK}>{name}</text>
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
         <text x="540" y="212" font-family="JetBrains Mono" font-size="37" text-anchor="middle" letter-spacing="4" fill={PAPER}>"EXAMPLE  /  AVERAGE"</text>
         <text x="540" y="385" font-family="Inter" font-size="66" letter-spacing="-2" text-anchor="middle" fill={PAPER}>{format!("( {} + {} + {} ) ÷ {}", WEEK[0].2,WEEK[1].2,WEEK[2].2,WEEK.len())}</text>
         <text x="540" y={721.+38.*(1.-p)} opacity={p} font-family="Inter" font-weight="700" font-size="340" text-anchor="middle" fill={GOLD}>{avg_days.to_string()}</text>
         <g opacity={p}>{duration}</g></g>);
    }
    svgr!(<g>{key}{title}{grid}{rows}
      <text x="540" y={920.+28.*(1.-p)} opacity={p} text-anchor="middle" font-family="Inter" font-weight="700" font-size={z} letter-spacing={-z*0.04} fill={RED}>{metric}</text>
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
        <text x="513" y={y} font-size="51" font-family="Inter" letter-spacing="-2" fill={PAPER}>{name}</text>
        <text x="960" y={y} font-size="51" font-family="JetBrains Mono" text-anchor="end" fill={GOLD}>{format!("{days}d")}</text></g>)
    }).collect::<Vec<_>>();
    svgr!(<g>{key}<text x="270" y="677" text-anchor="middle" font-family="Inter" font-size="453" font-weight="700" fill={PAPER}>{counter.to_string()}</text>{figures}{label}</g>)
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
          <text x={w/2.} y="72" font-family="Inter" text-anchor="middle" letter-spacing="-1.5" font-size="50" fill={if own{INK}else{PAPER}}>{line}</text>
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
        svgr!(<g><text x="222" y={y} font-size="40" font-family="JetBrains Mono" fill="#635b4f">{k}</text>
         <text x="454" y={y} font-size="52" letter-spacing="-1.8" font-family="Inter" fill={INK} opacity={a}>{v}</text>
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
       <text x="222" y="301" font-size="33" font-family="JetBrains Mono" letter-spacing="3" fill={RED}>"EXAMPLE   /   TASK BRIEF"</text>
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
          <text y="14" font-family="JetBrains Mono" font-size="39" text-anchor="middle" fill={INK}>{s}</text>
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
          <text x="117" y="95" font-family="Inter" font-weight="700" font-size="56" letter-spacing="-2.4" fill={text}>{label}</text>
          <text x="849" y="90" font-family="JetBrains Mono" font-size="41" text-anchor="end" fill={if route&&!close{GOLD}else{text}}>{badge}</text>
        </g>)
    }).collect::<Vec<_>>();
    svgr!(<g>{top}{head}{list}</g>)
}

impl Example {
    fn cover<'a>(&'a self, s: &'a Shot, ctx: &FFramesContext<'a, '_>, t: f32) -> Svgr<'a> {
        let Some([first, last]) = &self.copy else {
            return svgr!(<g/>);
        };
        let a = ease(t, -0.06, 0.44);
        let b = ease(t, -0.03, 0.56);
        let mark = if let Some(subject) = s
            .subjects
            .first()
            .filter(|v| !v.mark.is_empty() && first.contains(&v.name))
        {
            if let Some(img) = ctx.get_image(&subject.mark) {
                svgr!(<image href={img.href()} x="422" y="150" width="236" height="236"/>)
            } else {
                svgr!(<g/>)
            }
        } else {
            svgr!(<g/>)
        };
        let z = fit(first, 164., 926.);
        let second = serif(last, 735. + 92. * (1. - b), 164., GOLD);
        svgr!(<g>{mark}<text x="540" y={556.+64.*(1.-a)} font-family="Inter" font-weight="700" text-anchor="middle" letter-spacing={-0.06*z} font-size={z} fill={PAPER}>{first.as_str()}</text><g opacity={b}>{second}</g></g>)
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
        let light = matches!(view, "wait" | "calendar" | "changes" | "route");
        let paper = if light { PAPER } else { "#101013" };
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
                svgr!(<text x="540" y={562.+32.*(1.-ease(t,cue.at,0.12))} text-anchor="middle" font-size={size} fill={PAPER} font-family="Inter" font-weight="700" letter-spacing={-0.043*size}>{line}</text>)
            }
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
            let opacity = if matches!(view, "cover" | "bridge") {
                0.68
            } else {
                0.39
            };
            let plate =
                svgr!(<image href={image.href()} width="1080" height={h} opacity={opacity}/>);
            push(
                plate,
                (if split { 1128. / h } else { 1. }) + 0.08 * ramp(t, 0., len),
                (540., 0.),
            )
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
        let sub = if !quiet && matches!(view, "bridge" | "pause") {
            svgr!(<g/>)
        } else {
            detail::subtitle(&cue.text, &s.text, if split { 1128. } else { 1520. })
        };
        let grain = ctx.get_image("grain.png").unwrap();
        let art = if view == "average" {
            art
        } else {
            push(art, 0.975 + 0.05 * ramp(t, 0., len), (540., 560.))
        };
        svgr!(<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1920" viewBox="0 0 1080 1920">
          <rect width="1080" height="1920" fill={paper}/>{photo}
          <image href={grain.href()} width="1152" height="2016" opacity="0.35"/>
          <g transform={if split{"translate(0 0)"}else{"translate(0 360)"}}>{art}</g>
          {presenter}{sub}
        </svg>)
    }
}
