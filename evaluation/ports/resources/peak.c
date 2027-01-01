// A tiny parent keeps the Python harness's memory high-water mark out of
// each child. Linux reports ru_maxrss in KiB and includes the entire process.
#define _GNU_SOURCE
#include <stdio.h>
#include <stdlib.h>
#include <sys/resource.h>
#include <sys/wait.h>
#include <unistd.h>
#include <errno.h>

int main(int argc, char **argv) {
    if (argc < 2) return 2;
    pid_t child = fork();
    if (child == -1) { perror("fork"); return 1; }
    if (child == 0) {
        alarm(120);
        execvp(argv[1], argv + 1);
        perror("execvp");
        _exit(127);
    }
    int status;
    struct rusage usage;
    while (wait4(child, &status, 0, &usage) == -1) {
        if (errno != EINTR) { perror("wait4"); return 1; }
    }
    if (!WIFEXITED(status) || WEXITSTATUS(status) != 0) return 1;
    fprintf(stderr, "peakKiB=%ld\n", usage.ru_maxrss);
    return 0;
}
