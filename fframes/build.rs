fn main() {
    // Optional local static x264 for hosts with an older Homebrew ABI.
    println!("cargo:rerun-if-changed=.cache/codec/libx264.a");
    if let Ok(path) = std::fs::canonicalize(".cache/codec/libx264.a") {
        println!(
            "cargo:rustc-link-search=native={}",
            path.parent().unwrap().display()
        );
    }
}
