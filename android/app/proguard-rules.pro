# Keep Firebase and iSPORTS data models intact under R8 minification
-keepattributes Signature
-keepattributes *Annotation*
-keep class com.indian.isports.data.model.** { *; }
-dontwarn com.google.firebase.**
