const std = @import("std");
const pele = @import("pele");

fn pass(allocator: std.mem.Allocator, sources: []const []const u8, writer: ?*std.Io.Writer, corpus: bool) !usize {
    var total: usize = 0;
    for (sources) |source| {
        var svg = std.Io.Writer.Allocating.init(allocator);
        defer svg.deinit();
        var meta = pele.renderWithOptions(allocator, source, &svg.writer, .{ .now_ms = 1768478400000 }) catch |err| {
            if (!corpus) return err;
            switch (@as(anyerror, err)) {
                error.InvalidDiagram, error.UnsupportedDiagram, error.UnsupportedSyntax, error.LimitExceeded, error.SemanticError, error.EmptyDiagram, error.UnsupportedText, error.InvalidDimensions, error.UnsupportedShape => try writer.?.writeInt(u32, 0, .little),
                else => return err,
            }
            continue;
        };
        defer meta.deinit();
        const bytes = svg.written();
        if (bytes.len == 0) return error.EmptySVG;
        if (writer) |out| {
            try out.writeInt(u32, @intCast(bytes.len), .little);
            try out.writeAll(bytes);
        }
        total += bytes.len;
    }
    return total;
}

pub fn main(init: std.process.Init) !void {
    const allocator = init.gpa;
    var args = std.process.Args.Iterator.init(init.minimal.args);
    _ = args.skip();
    const mode = args.next() orelse "";
    const corpus = std.mem.eql(u8, mode, "--corpus");
    const verify = std.mem.eql(u8, mode, "--verify");
    if (args.next() != null or (mode.len != 0 and !corpus and !verify)) return error.InvalidArguments;
    var input_buffer: [4096]u8 = undefined;
    var input = std.Io.File.stdin().readerStreaming(init.io, &input_buffer);
    const data = try input.interface.allocRemaining(allocator, .limited(64 * 1024 * 1024));
    defer allocator.free(data);
    var sources: std.ArrayList([]const u8) = .empty;
    defer sources.deinit(allocator);
    var pos: usize = 0;
    while (pos < data.len) {
        const n = std.mem.readInt(u32, data[pos..][0..4], .little);
        pos += 4;
        try sources.append(allocator, data[pos..][0..n]);
        pos += n;
    }
    if (sources.items.len == 0) return error.EmptyWorkload;
    var output_buffer: [4096]u8 = undefined;
    var output = std.Io.File.stdout().writerStreaming(init.io, &output_buffer);
    const writer = &output.interface;
    if (verify or corpus) {
        _ = try pass(allocator, sources.items, writer, corpus);
    } else {
        var times: [7]f64 = undefined;
        var expected: usize = 0;
        for (0..10) |i| {
            const start = std.Io.Clock.Timestamp.now(init.io, .awake).raw.nanoseconds;
            const total = try pass(allocator, sources.items, null, false);
            const end = std.Io.Clock.Timestamp.now(init.io, .awake).raw.nanoseconds;
            if (i == 0) expected = total;
            if (total != expected) return error.LengthChanged;
            if (i >= 3) times[i - 3] = @as(f64, @floatFromInt(end - start)) / 1e6;
        }
        try std.json.Stringify.value(.{ .times = times, .bytes = expected }, .{}, writer);
    }
    try writer.flush();
}
