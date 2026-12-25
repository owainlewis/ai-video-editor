use fframes::{
    AudioMixOptions, EncoderOptions, LimiterOptions, MediaDirectory, MediaProcessingOptions,
    RenderOptions, Video, cli, pix_fmt::YuvMatrix,
};
use fframes_skia_renderer::cli::SkiaRenderers;
use std::process::ExitCode;
pub fn run(video: &(impl Video + Send + Sync)) -> ExitCode {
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
        audio_mix: AudioMixOptions {
            limiter: Some(LimiterOptions {
                ceiling_db: -2.2,
                ..Default::default()
            }),
            ..Default::default()
        },
        video_encoder_options: EncoderOptions {
            preferred_encoder: Some("libx264"),
            color_matrix: YuvMatrix::Bt709,
            codec_params: Some(&[("crf", "18"), ("preset", "veryfast")]),
            ..Default::default()
        },
        ..Default::default()
    };
    cli::new(video, options)
        .args(args)
        .renderers(SkiaRenderers::default())
        .run()
}
