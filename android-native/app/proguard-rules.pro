# Keep source file and line numbers for readable release stack traces
-keepattributes SourceFile,LineNumberTable
-renamesourcefileattribute SourceFile

# Kotlinx Serialization
-keepattributes *Annotation*, InnerClasses
-dontnote kotlinx.serialization.SerializationKt
-keep,includedescriptorclasses class app.splity.android.data.model.**$$serializer { *; }
-keepclassmembers class app.splity.android.data.model.** {
    *** Companion;
}
-keepclasseswithmembers class app.splity.android.data.model.** {
    kotlinx.serialization.KSerializer serializer(...);
}
-keep,includedescriptorclasses class app.splity.android.data.remote.**$$serializer { *; }
-keepclassmembers class app.splity.android.data.remote.** {
    *** Companion;
}
-keepclasseswithmembers class app.splity.android.data.remote.** {
    kotlinx.serialization.KSerializer serializer(...);
}

# OkHttp optional platform annotations
-dontwarn okio.**
-dontwarn okhttp3.**
-dontwarn org.codehaus.mojo.animal_sniffer.IgnoreJRERequirement
-dontwarn org.conscrypt.**
-dontwarn org.bouncycastle.**
-dontwarn org.openjsse.**
