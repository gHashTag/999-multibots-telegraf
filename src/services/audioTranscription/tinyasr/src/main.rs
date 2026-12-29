use std::env;
use std::fs;
use std::path::Path;

use tinyasr::{Models, Transcription, Word};

/// TinyASR CLI binary for audio transcription.
///
/// Usage:
///   tinyasr <model_dir> <audio_file> <language> [beam_width]
///
/// Reads model.tzf and vad.onnx from <model_dir>.
/// Audio must be mono float32 16 kHz (little-endian).
/// Outputs JSON array to stdout: [{"text": "...", "start": 0.0, "end": 1.0}, ...]
fn main() -> Result<(), Box<dyn std::error::Error>> {
    let args: Vec<String> = env::args().collect();
    if args.len() < 4 {
        eprintln!(
            "Usage: tinyasr <model_dir> <audio_file> <language> [beam_width]"
        );
        std::process::exit(1);
    }

    let model_dir = &args[1];
    let audio_file = &args[2];
    let language = &args[3];
    let beam: usize = args.get(4).and_then(|b| b.parse().ok()).unwrap_or(4);

    // Validate model files exist
    let model_path = Path::new(model_dir).join("model.tzf");
    let vad_path = Path::new(model_dir).join("vad.onnx");

    if !model_path.exists() {
        eprintln!("Model file not found: {:?}", model_path);
        std::process::exit(1);
    }
    if !vad_path.exists() {
        eprintln!("VAD file not found: {:?}", vad_path);
        std::process::exit(1);
    }

    // Validate audio file exists
    if !Path::new(audio_file).exists() {
        eprintln!("Audio file not found: {:?}", audio_file);
        std::process::exit(1);
    }

    // Load model files
    let asr_bytes = fs::read(&model_path)?;
    let vad_bytes = fs::read(&vad_path)?;

    // Load TinyASR models
    let models = Models::load(tinyasr::Files { asr: &asr_bytes, vad: &vad_bytes })?;

    // Read audio file as little-endian float32 samples
    let audio_data = fs::read(audio_file)?;
    let samples: Vec<f32> = audio_data
        .chunks_exact(4)
        .map(|chunk| f32::from_le_bytes([chunk[0], chunk[1], chunk[2], chunk[3]]))
        .collect();

    // Run transcription
    let mut file = Transcription::new(&models, &samples, &[language], beam);

    // Collect transcription results
    let mut results: Vec<serde_json::Value> = Vec::new();
    while let Some(words) = file.next() {
        let segment: Vec<serde_json::Value> = words
            .iter()
            .map(|w: &Word| {
                serde_json::json!({
                    "text": w.text,
                    "start": w.start,
                    "end": w.end,
                    "join": w.join,
                })
            })
            .collect();
        results.push(serde_json::Value::Array(segment));
    }

    // Output JSON to stdout
    let output = serde_json::to_string(&results)?;
    println!("{}", output);

    Ok(())
}
