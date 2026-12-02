/* Small, deliberately bounded libnspire client. No OS update or delete commands. */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "nspire.h"

static void check(int code) {
    if (code) { fprintf(stderr, "Calculator: %s (%d)\n", nspire_strerror(code), code); exit(1); }
}
int main(int argc, char **argv) {
    if (argc < 2) { fprintf(stderr, "Usage: link info | list PATH | mkdir PATH | put LOCAL REMOTE | get REMOTE LOCAL | screen LOCAL.ppm\n"); return 2; }
    nspire_handle_t *h = NULL;
    check(nspire_init(&h));
    if (!strcmp(argv[1], "info")) {
        struct nspire_devinfo i;
        check(nspire_device_info(h, &i));
        printf("OS %u.%u.%u; LCD %ux%u; free storage %llu bytes\n",
            i.versions[0].major, i.versions[0].minor, i.versions[0].build,
            i.lcd.width, i.lcd.height, (unsigned long long)i.storage.free);
    } else if (!strcmp(argv[1], "list") && argc == 3) {
        struct nspire_dir_info *d = NULL;
        check(nspire_dirlist(h, argv[2], &d));
        for (unsigned long j=0; j<d->num; j++)
            printf("%s\t%lu\t%s\n", d->items[j].type == NSPIRE_DIR ? "DIR" : "FILE", d->items[j].size, d->items[j].name);
        nspire_dirlist_free(d);
    } else if (!strcmp(argv[1], "mkdir") && argc == 3) {
        check(nspire_dir_create(h, argv[2]));
    } else if (!strcmp(argv[1], "put") && argc == 4) {
        /* Refuse overwriting any existing calculator file. */
        struct nspire_dir_item item;
        int attr = nspire_attr(h, argv[3], &item);
        if (!attr) { fprintf(stderr, "Destination exists; choose a new name.\n"); return 1; }
        if (attr != -NSPIRE_ERR_NONEXIST) check(attr);
        FILE *f = fopen(argv[2], "rb");
        if (!f) { perror(argv[2]); return 1; }
        fseek(f, 0, SEEK_END); long length = ftell(f); rewind(f);
        if (length < 0 || length > 1024*1024) return 2;
        void *data = malloc(length ? (size_t)length : 1);
        if (!data || fread(data, 1, length, f) != (size_t)length) return 1;
        fclose(f);
        check(nspire_file_write(h, argv[3], data, length));
        free(data);
        printf("Sent %ld bytes to %s\n", length, argv[3]);
    } else if (!strcmp(argv[1], "get") && argc == 4) {
        struct nspire_dir_item item;
        check(nspire_attr(h, argv[2], &item));
        if (item.size > 1024*1024) return 2;
        /* Reading an open document can serialize its new state after attr().
           Leave room for that growth rather than trusting the earlier size. */
        size_t capacity = 1024*1024;
        void *data = malloc(capacity); size_t received = 0;
        if (!data) return 1;
        check(nspire_file_read(h, argv[2], data, capacity, &received));
        if (received > capacity) return 2;
        FILE *f = fopen(argv[3], "wbx");
        if (!f) { perror(argv[3]); return 1; }
        if (fwrite(data, 1, received, f) != received) return 1;
        fclose(f); free(data);
        printf("Received %zu bytes\n", received);
    } else if (!strcmp(argv[1], "screen") && argc == 3) {
        struct nspire_image *image = NULL;
        check(nspire_screenshot(h, &image));
        if (image->width != 320 || image->height != 240 || image->bpp != 16) return 2;
        FILE *f = fopen(argv[2], "wbx");
        if (!f) { perror(argv[2]); return 1; }
        fprintf(f, "P6\n%u %u\n255\n", image->width, image->height);
        for (unsigned j=0; j<(unsigned)image->width*image->height; j++) {
            unsigned pixel = image->data[j*2] | (image->data[j*2+1] << 8);
            unsigned char rgb[] = {((pixel >> 11)&31)*255/31, ((pixel >> 5)&63)*255/63, (pixel&31)*255/31};
            if (fwrite(rgb, 1, 3, f) != 3) return 1;
        }
        fclose(f); free(image);
        printf("Captured 320 x 240 display to %s\n", argv[2]);
    } else { fprintf(stderr, "Invalid arguments\n"); return 2; }
    nspire_free(h);
    return 0;
}
