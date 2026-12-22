// Adapted from the local Watch movie audit. Require hardware AVC decoding,
// check every presentation time, and read the selected button from the pixels.
#import <AVFoundation/AVFoundation.h>
#import <VideoToolbox/VideoToolbox.h>
#import <ImageIO/ImageIO.h>
#import <sys/sysctl.h>
#import <unistd.h>
#define check(expr) do { if (!(expr)) { fprintf(stderr, "Check failed at %d: %s\n", __LINE__, #expr); exit(1); } } while (0)
static void pressure(void) {
    int level=0;
    size_t size=sizeof level;
    double load=0;
    check(sysctlbyname("kern.memorystatus_vm_pressure_level",&level,&size,0,0)==0 && level==1);
    check(getloadavg(&load,1)==1 && load <= .92 * sysconf(_SC_NPROCESSORS_ONLN));
}
static void saveFrame(CVImageBufferRef pixel,const char *folder,int index) {
    CGImageRef image=NULL;
    check(VTCreateCGImageFromCVPixelBuffer(pixel,NULL,&image)==0);
    NSString *name=[NSString stringWithFormat:@"%s/check-%d.jpg",folder,index];
    check(![[NSFileManager defaultManager] fileExistsAtPath:name]);
    NSURL *target=[NSURL fileURLWithPath:name];
    CGImageDestinationRef out=CGImageDestinationCreateWithURL((__bridge CFURLRef)target,CFSTR("public.jpeg"),1,NULL);
    check(out!=NULL);
    CGImageDestinationAddImage(out,image,NULL);
    check(CGImageDestinationFinalize(out));
    CFRelease(out);
    CGImageRelease(image);
}
static int luminance(const uint8_t *p,size_t stride,int x,int y) {
    int n=0;
    for(int k=-10;k<=10;k++) n+=p[y*stride+x+k];
    return n/21;
}
int main(int argc, char **argv) {
  @autoreleasepool {
    check(argc>=4);
    pressure();
    NSData *json=[NSData dataWithContentsOfFile:@(argv[2])];
    NSDictionary *map=[NSJSONSerialization JSONObjectWithData:json options:0 error:NULL];
    NSArray *samples=map[@"samples"], *sections=map[@"sections"];
    int fps=[map[@"fps"] intValue];
    check(fps==20 && samples.count>0);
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
    int frames=0, selected=0, markers=0;
    __block int delivered=0,checked=0,wrong=0,minActive=255,maxOther=0,repeats=0;
    __block unsigned long long prior=0;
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
      check(CMTimeCompare(time,CMTimeMake(frames,fps))==0);
      if (!session) {
        NSDictionary *only=@{(__bridge NSString *)kVTVideoDecoderSpecification_RequireHardwareAcceleratedVideoDecoder:@YES};
        check(CMFormatDescriptionGetMediaSubType(CMSampleBufferGetFormatDescription(sample))==kCMVideoCodecType_H264);
        check(VTDecompressionSessionCreate(NULL,CMSampleBufferGetFormatDescription(sample),(__bridge CFDictionaryRef)only,NULL,NULL,&session)==0);
        CFTypeRef hw=NULL;
        check(VTSessionCopyProperty(session,kVTDecompressionPropertyKey_UsingHardwareAcceleratedVideoDecoder,NULL,&hw)==0);
        check(hw && CFEqual(hw,kCFBooleanTrue));
        CFRelease(hw);
      }
      int index=frames;
      BOOL save=NO;
      for (int j=4;j<argc;j++) if (index==atoi(argv[j])) save=YES;
      if(save) selected++;
      NSArray *row=samples[index];
      int cells=0,active=[row[4] intValue];
      for(NSDictionary *s in sections)
        if(index>=[s[@"firstFrame"] intValue] && index<=[s[@"lastFrame"] intValue]) cells=(int)[s[@"marks"] count];
      check(cells>0 && [row[0] intValue]==index);
      VTDecompressionOutputHandler handler=^(OSStatus status,VTDecodeInfoFlags info,CVImageBufferRef pixel,CMTime pts,CMTime duration) {
        check(status==0 && pixel && !(info & kVTDecodeInfo_FrameDropped));
        check(CMTimeCompare(pts,CMTimeMake(index,fps))==0);
        check(CVPixelBufferGetWidth(pixel)==1200 && CVPixelBufferGetHeight(pixel)==750);
        check(CVPixelBufferGetPlaneCount(pixel)==2);
        check(CVPixelBufferLockBaseAddress(pixel,kCVPixelBufferLock_ReadOnly)==0);
        const uint8_t *p=CVPixelBufferGetBaseAddressOfPlane(pixel,0);
        size_t stride=CVPixelBufferGetBytesPerRowOfPlane(pixel,0);
        unsigned long long field=0;
        for (int y=208;y<=543;y+=9) for(int x=60;x<=835;x+=11) field=field*31+p[y*stride+x];
        if(index && prior==field) repeats++;
        prior=field;
        // At this viewport and device scale the selected timeline button has
        // a bright 1 px top border. Search only within the border, not the type.
        for(int j=0;j<cells;j++) {
          int x=28+(int)((j+.5)*(1144.0+6)/cells)-3, l=0;
          for(int y=676;y<=681;y++) l=MAX(l,luminance(p,stride,x,y));
          checked++;
          if (j==active) minActive=MIN(minActive,l);
          else maxOther=MAX(maxOther,l);
          if ((l>106)!=(j==active)) wrong++;
        }
        CVPixelBufferUnlockBaseAddress(pixel,kCVPixelBufferLock_ReadOnly);
        delivered++;
        if (save) saveFrame(pixel,argv[3],index);
      };
      check(VTDecompressionSessionDecodeFrameWithOutputHandler(session,sample,0,NULL,handler)==0);
      CFRelease(sample);
      frames++;
    }
    check(session && VTDecompressionSessionWaitForAsynchronousFrames(session)==0);
    check(reader.status==AVAssetReaderStatusCompleted && frames==samples.count && delivered==frames);
    VTDecompressionSessionInvalidate(session);
    CFRelease(session);
    printf("{\"hardwareDecode\":true,\"presentationTimesChecked\":%d,\"decoded\":%d,\"framePeriodMs\":50,\"reviewSamples\":%d,\"emptyMarkers\":%d,\"cueCells\":%d,\"wrong\":%d,\"minActiveLuma\":%d,\"maxOtherLuma\":%d,\"adjacentGridRepeats\":%d}\n",frames,delivered,selected,markers,checked,wrong,minActive,maxOther,repeats);
    check(wrong==0 && repeats==0);
  }
}
