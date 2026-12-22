// Local evidence audit only. Read packets from the MP4 and require hardware
// H.264 decoding. No browser, rendering, re-encoding or frame directory.
#import <AVFoundation/AVFoundation.h>
#import <VideoToolbox/VideoToolbox.h>
#import <ImageIO/ImageIO.h>
#import <sys/sysctl.h>
#import <unistd.h>
#define check(expr) do { if (!(expr)) { fprintf(stderr, "Check failed at %d: %s\n", __LINE__, #expr); exit(1); } } while (0)
static void pressure(void) {
    int level = 0;
    size_t size = sizeof level;
    double load = 0;
    check(sysctlbyname("kern.memorystatus_vm_pressure_level", &level, &size, 0, 0)==0 && level==1);
    check(getloadavg(&load,1)==1 && load <= .92 * sysconf(_SC_NPROCESSORS_ONLN));
}
int main(int argc, char **argv) {
  @autoreleasepool {
    check(argc==3);
    pressure();
    NSURL *file=[NSURL fileURLWithPath:@(argv[1])];
    AVURLAsset *asset=[AVURLAsset URLAssetWithURL:file options:nil];
    AVAssetTrack *track=[[asset tracksWithMediaType:AVMediaTypeVideo] firstObject];
    check(track!=nil && VTIsHardwareDecodeSupported(kCMVideoCodecType_H264));
    NSError *error=nil;
    AVAssetReader *reader=[[AVAssetReader alloc] initWithAsset:asset error:&error];
    check(reader!=nil);
    AVAssetReaderTrackOutput *stream=[AVAssetReaderTrackOutput assetReaderTrackOutputWithTrack:track outputSettings:nil];
    stream.alwaysCopiesSampleData=NO;
    [reader addOutput:stream];
    check([reader startReading]);
    VTDecompressionSessionRef session=NULL;
    int frames=0, samples=0, markers=0;
    __block int delivered=0;
    for(;;) @autoreleasepool {
      CMSampleBufferRef sample=[stream copyNextSampleBuffer];
      if (!sample) break;
      if (CMSampleBufferGetNumSamples(sample)==0) {
        check(CMSampleBufferGetTotalSampleSize(sample)==0);
        markers++;
        CFRelease(sample);
        continue;
      }
      if (frames%25==0) pressure();
      CMTime time=CMSampleBufferGetPresentationTimeStamp(sample);
      check(CMTimeCompare(time,CMTimeMake(frames,20))==0);
      if (!session) {
        NSDictionary *only=@{(__bridge NSString *)kVTVideoDecoderSpecification_RequireHardwareAcceleratedVideoDecoder:@YES};
        CMFormatDescriptionRef format=CMSampleBufferGetFormatDescription(sample);
        fprintf(stderr, "Track subtype 0x%x / AVC 0x%x. Sample size %zu.\n",
                CMFormatDescriptionGetMediaSubType(format),kCMVideoCodecType_H264,CMSampleBufferGetTotalSampleSize(sample));
        check(CMFormatDescriptionGetMediaSubType(format)==kCMVideoCodecType_H264);
        check(VTDecompressionSessionCreate(NULL,format,(__bridge CFDictionaryRef)only,NULL,NULL,&session)==0);
        CFTypeRef hw=NULL;
        check(VTSessionCopyProperty(session,kVTDecompressionPropertyKey_UsingHardwareAcceleratedVideoDecoder,NULL,&hw)==0);
        check(hw && CFEqual(hw,kCFBooleanTrue));
        CFRelease(hw);
      }
      int index=frames;
      BOOL save=index==0 || index==14 || index==16 || index==39 || index==40 || index==109 || index==153 || index==171 || index==176 || index==279;
      if(save) samples++;
      VTDecompressionOutputHandler handler=^(OSStatus status,VTDecodeInfoFlags info,CVImageBufferRef pixel,CMTime pts,CMTime duration) {
        check(status==0 && pixel && !(info & kVTDecodeInfo_FrameDropped));
        check(CMTimeCompare(pts,CMTimeMake(index,20))==0);
        check(CVPixelBufferGetWidth(pixel)==1200 && CVPixelBufferGetHeight(pixel)==750);
        delivered++;
        if (save) {
          CGImageRef image=NULL;
          check(VTCreateCGImageFromCVPixelBuffer(pixel,NULL,&image)==0);
          NSString *name=[NSString stringWithFormat:@"%s/check-%d.jpg",argv[2],index];
          NSURL *target=[NSURL fileURLWithPath:name];
          CGImageDestinationRef out=CGImageDestinationCreateWithURL((__bridge CFURLRef)target,CFSTR("public.jpeg"),1,NULL);
          check(out!=NULL);
          CGImageDestinationAddImage(out,image,NULL);
          check(CGImageDestinationFinalize(out));
          CFRelease(out);
          CGImageRelease(image);
        }
      };
      check(VTDecompressionSessionDecodeFrameWithOutputHandler(session,sample,0,NULL,handler)==0);
      CFRelease(sample);
      frames++;
    }
    check(session && VTDecompressionSessionWaitForAsynchronousFrames(session)==0);
    check(reader.status==AVAssetReaderStatusCompleted && frames==280 && delivered==frames);
    VTDecompressionSessionInvalidate(session);
    CFRelease(session);
    printf("{\"hardwareDecode\":true,\"presentationTimesChecked\":%d,\"decoded\":%d,\"framePeriodMs\":50,\"reviewSamples\":%d,\"emptyMarkers\":%d}\n",frames,delivered,samples,markers);
  }
}
