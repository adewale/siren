// Local Node-API bridge. All parsing, layout and SVG generation are Blood.
// Each call owns its input, option and output buffers. No JS references
// or native pointers are retained after the synchronous call.
#include <node_api.h>
#include <stdlib.h>
#include "siren.h"

static uint8_t *copy_text(napi_env env, napi_value value, size_t *n) {
    if (napi_get_value_string_utf8(env,value,NULL,0,n)!=napi_ok || *n==SIZE_MAX)
        return NULL;
    uint8_t *bytes=malloc(*n+1);
    if (bytes && napi_get_value_string_utf8(env,value,(char *)bytes,*n+1,n)!=napi_ok) {
        free(bytes);
        return NULL;
    }
    return bytes;
}

static napi_value draw(napi_env env, napi_callback_info info) {
    size_t argc=7, length=0, extra_len=0, cap=32768;
    napi_value args[7], result=NULL;
    uint8_t *text=NULL, *extra=NULL, *out=NULL;
    double size, pad, width, now;
    int32_t flags;
    const char *error="Invalid native render arguments";
    if (napi_get_cb_info(env,info,&argc,args,NULL,NULL)!=napi_ok ||
        argc<6 || napi_get_value_double(env,args[1],&size)!=napi_ok ||
        napi_get_value_double(env,args[2],&pad)!=napi_ok ||
        napi_get_value_double(env,args[3],&width)!=napi_ok ||
        napi_get_value_int32(env,args[4],&flags)!=napi_ok ||
        napi_get_value_double(env,args[5],&now)!=napi_ok) goto done;
    text=copy_text(env,args[0],&length);
    if (argc==7) extra=copy_text(env,args[6],&extra_len);
    if (!text || (argc==7 && !extra)) goto done;
    for (;;) {
        error="Cannot allocate native output";
        out=malloc(cap);
        if (!out) goto done;
        int32_t n=extra
            ? siren_render_prefixed(text,length,out,cap,size,pad,width,flags,now,extra,extra_len)
            : siren_render_at(text,length,out,cap,size,pad,width,flags,now);
        if (n==0) {
            error="Native renderer trapped";
            goto done;
        }
        if (n<0) {
            napi_create_int32(env,n,&result);
            break;
        }
        if ((size_t)n<=cap) {
            error="Cannot decode native result";
            napi_create_string_utf8(env,(const char *)out,n,&result);
            break;
        }
        free(out);
        out=NULL;
        cap=(size_t)n;
    }
done:
    free(text);
    free(extra);
    free(out);
    if (!result) napi_throw_error(env,NULL,error);
    return result;
}

NAPI_MODULE_INIT() {
    napi_value render;
    if (napi_create_function(env,"draw",NAPI_AUTO_LENGTH,draw,NULL,&render)!=napi_ok)
        return NULL;
    return render;
}
