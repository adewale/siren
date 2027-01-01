use std::io::{self, Read, Write};
use std::time::{SystemTime, UNIX_EPOCH};

const NOW: u128 = 1_768_478_400_000;

#[cfg(pelago)]
fn render(text: &str, raw: bool) -> Result<String, &'static str> {
    let options = pelago::RenderOptions { raw, ..Default::default() };
    pelago::render(text, &options)
        .map(|r| r.svg)
        .map_err(|e| e.code.as_str())
}

#[cfg(pele)]
fn render(text: &str, _raw: bool) -> Result<String, &'static str> {
    pele::render(text)
        .map(|r| r.svg)
        .map_err(|e| e.code.as_str())
}

#[cfg(pelers)]
fn render(text: &str, _raw: bool) -> Result<String, &'static str> {
    use pelers::PelersErrorCode::*;
    let options = pelers::RenderOptions { now: Some(NOW as f64), ..Default::default() };
    pelers::parse(text)
        .and_then(|model| pelers::render_with(&model, &options))
        .map(|r| r.svg)
        .map_err(|e| match e.code {
            UnsupportedDiagram => "unsupported-diagram",
            Syntax => "syntax",
            Semantic => "semantic",
            Limit => "limit",
        })
}

fn main() -> io::Result<()> {
    assert_eq!(SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_millis(), NOW);
    let raw = std::env::args().nth(1).as_deref() == Some("raw");
    let mut input = io::stdin().lock();
    let mut output = io::BufWriter::new(io::stdout().lock());
    let mut n = [0u8; 4];
    while input.read_exact(&mut n).is_ok() {
        let mut buf = vec![0; u32::from_le_bytes(n) as usize];
        input.read_exact(&mut buf)?;
        let text = std::str::from_utf8(&buf).unwrap();
        let result = match std::panic::catch_unwind(|| render(text, raw)) {
            Ok(Ok(svg)) => svg,
            Ok(Err(code)) => code.to_owned(),
            Err(_) => "panic".to_owned(),
        };
        output.write_all(&(result.len() as u32).to_le_bytes())?;
        output.write_all(result.as_bytes())?;
    }
    output.flush()
}
