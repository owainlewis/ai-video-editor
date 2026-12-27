//! Reel design sheet. Measurements are in the 1080 x 1920 frame. Type
//! tracking is in em, motion durations in seconds. Keep content and shot
//! selection in the planner. Rebuild the renderer to audition a change.
pub const SANS: &str = "Helvetica";
pub const SERIF: &str = "Signifier";
pub const INK: &str = "#141518";
pub const PAPER: &str = "#f5f2e9";
pub const GOLD: &str = "#ffdc91";
pub const MARKER: &str = "#f1d685";

pub mod title {
    pub const SIZE: f32 = 159.;
    pub const MEASURE: f32 = 914.;
    pub const TRACK: f32 = -0.054;
    pub const LEADING: f32 = 0.98;
    pub const ENTER: f32 = 0.35;
}
pub mod caption {
    pub const SIZE: f32 = 46.;
    pub const TRACK: f32 = -0.025;
    pub const HEIGHT: f32 = 74.;
    pub const PAD: f32 = 24.;
    pub const PORTRAIT: f32 = 1520.;
    pub const SEAM: f32 = 1128.;
}
pub mod card {
    pub const WIDTH: f32 = 910.;
    pub const PAD: f32 = 67.;
    pub const RADIUS: f32 = 13.;
    pub const SIZE: f32 = 62.;
    pub const TRACK: f32 = -0.036;
    pub const REVEAL: f32 = 0.45;
}
pub mod diagram {
    pub const LABEL: f32 = 68.;
    pub const ENTER: f32 = 0.34;
    pub const TRACK: f32 = -0.044;
}

pub mod line {
    pub const STRANDS: usize = 23;
    pub const WEIGHT: f32 = 1.65;
    pub const ACCENT: &str = "#ecc38d";
    pub const SURFACE: &str = "#121315";
    pub const BORDER: &str = "#434344";
}

pub mod selection {
    pub const BLUE: &str = "#3156ff";
    pub const STROKE: f32 = 3.;
    pub const HANDLE: f32 = 16.;
    pub const SNAP: f32 = 0.18;
}
