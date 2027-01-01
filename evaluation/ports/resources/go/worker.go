// Pair this file with one adapter for the selected public Go renderer.
package main

import (
	"bufio"
	"encoding/binary"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"os"
	"strings"
	"time"
	"unicode/utf8"
)

func sources() []string {
	input := bufio.NewReader(os.Stdin)
	var texts []string
	for {
		var size uint32
		if err := binary.Read(input, binary.LittleEndian, &size); err == io.EOF {
			break
		} else if err != nil {
			panic(err)
		}
		buf := make([]byte, size)
		if _, err := io.ReadFull(input, buf); err != nil {
			panic(err)
		}
		if !utf8.Valid(buf) {
			panic("invalid input encoding")
		}
		texts = append(texts, string(buf))
	}
	if len(texts) == 0 {
		panic("empty workload")
	}
	return texts
}

func mustRender(text string, options *renderSettings) string {
	out, err := render(text, options)
	if err != nil {
		panic(err)
	}
	if len(out) == 0 {
		panic("empty SVG")
	}
	return out
}

// Only --corpus continues after a fault. A failed operation gets its own
// stderr record so it cannot be interpreted as an ordinary rejection.
func corpus(text string, options *renderSettings) (out string, fault string) {
	defer func() {
		if failure := recover(); failure != nil {
			out = ""
			fault = fmt.Sprintf("panic: %v", failure)
		}
	}()
	out, err := render(text, options)
	if err != nil {
		var refusal *diagramError
		if errors.As(err, &refusal) {
			return "", ""
		}
		return "", fmt.Sprintf("unexpected %T: %v", err, err)
	}
	if !strings.HasPrefix(out, "<svg") || !utf8.ValidString(out) {
		return "", "missing or invalid SVG"
	}
	return out, ""
}

func main() {
	mode := ""
	if len(os.Args) == 2 {
		mode = os.Args[1]
	}
	if len(os.Args) > 2 || (len(os.Args) == 2 && mode != "--verify" && mode != "--corpus") {
		panic("usage: limu [--verify | --corpus]")
	}
	texts := sources()
	options := optionsAt(time.UnixMilli(1768478400000).UTC())
	if mode != "" {
		out := bufio.NewWriter(os.Stdout)
		faults := json.NewEncoder(os.Stderr)
		for index, text := range texts {
			var drawing string
			if mode == "--corpus" {
				var fault string
				drawing, fault = corpus(text, options)
				if fault != "" {
					if err := faults.Encode(map[string]any{"index": index, "fault": fault}); err != nil {
						panic(err)
					}
				}
			} else {
				drawing = mustRender(text, options)
			}
			if uint64(len(drawing)) > uint64(^uint32(0)) {
				panic("oversized frame")
			}
			if err := binary.Write(out, binary.LittleEndian, uint32(len(drawing))); err != nil {
				panic(err)
			}
			if _, err := out.WriteString(drawing); err != nil {
				panic(err)
			}
		}
		if err := out.Flush(); err != nil {
			panic(err)
		}
		return
	}
	var times [7]float64
	expected := 0
	for pass := -3; pass < len(times); pass++ {
		total := 0
		start := time.Now()
		for _, text := range texts {
			total += len(mustRender(text, options))
		}
		ms := float64(time.Since(start).Nanoseconds()) / 1e6
		if pass == -3 {
			expected = total
		}
		if total != expected {
			panic("SVG length changed")
		}
		if pass >= 0 {
			times[pass] = ms
		}
	}
	if err := json.NewEncoder(os.Stdout).Encode(map[string]any{"times": times, "bytes": expected}); err != nil {
		panic(err)
	}
}
