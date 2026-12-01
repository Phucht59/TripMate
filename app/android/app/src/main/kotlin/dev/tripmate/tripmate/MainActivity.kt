package dev.tripmate.tripmate

import android.app.Activity
import android.app.KeyguardManager
import android.content.Intent
import android.os.Build
import android.os.StatFs
import android.os.SystemClock
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.AtomicFile
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodCall
import io.flutter.plugin.common.MethodChannel
import java.io.File
import java.security.KeyStore
import java.util.UUID
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

class MainActivity : FlutterActivity() {
    private var request: MethodChannel.Result? = null
    private var authenticatedUntil = 0L
    private val secretAlias = "tripmate-prepared-v1"
    private val credentialRequest = 8092
    private val authenticationSeconds = 300
    private val payloadLimit = 256 * 1024
    private val keystore get() = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }

    private fun directory() = File(noBackupFilesDir, "prepared-v1").apply {
        check(isDirectory || mkdir())
    }

    private fun deviceId(): String {
        val record = AtomicFile(File(directory(), "installation"))
        if (record.baseFile.exists()) {
            val id = record.readFully().toString(Charsets.UTF_8)
            return UUID.fromString(id).toString()
        }
        val id = UUID.randomUUID().toString()
        val stream = record.startWrite()
        try {
            stream.write(id.toByteArray())
            record.finishWrite(stream)
        } catch (error: Exception) {
            record.failWrite(stream)
            throw error
        }
        return id
    }

    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, "dev.tripmate/prepared_trips")
            .setMethodCallHandler { call, result ->
                try {
                    when (call.method) {
                        "describe" -> result.success(
                            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R)
                                mapOf("id" to deviceId(), "directory" to directory().absolutePath)
                            else null
                        )
                        "authenticate" -> authenticate(result)
                        "freeBytes" -> result.success(StatFs(directory().absolutePath).availableBytes)
                        "lock" -> {
                            clearAuthorization()
                            result.success(null)
                        }
                        "revoke" -> {
                            clearAuthorization()
                            keystore.deleteEntry(secretAlias)
                            result.success(null)
                        }
                        "seal" -> result.success(seal(call))
                        "unseal" -> result.success(unseal(call))
                        else -> result.notImplemented()
                    }
                } catch (_: Exception) {
                    result.error("prepared_storage", "Device-protected storage is unavailable.", null)
                }
            }
    }

    private fun clearAuthorization() {
        authenticatedUntil = 0L
        request?.success(false)
        request = null
    }

    @Suppress("DEPRECATION")
    private fun authenticate(result: MethodChannel.Result) {
        val keyguard = requireNotNull(getSystemService(KeyguardManager::class.java))
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R ||
            !keyguard.isDeviceSecure || request != null
        ) {
            result.success(false)
            return
        }
        val intent = keyguard.createConfirmDeviceCredentialIntent(
            "Unlock prepared trips", "Confirm the Android screen lock."
        )
        if (intent == null) {
            result.success(false)
            return
        }
        startActivityForResult(intent, credentialRequest)
        request = result
    }

    @Deprecated("Android activity result callback")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode != credentialRequest) return
        val completion = request ?: return
        request = null
        val success = resultCode == Activity.RESULT_OK
        authenticatedUntil = if (success)
            SystemClock.elapsedRealtime() + authenticationSeconds * 1000L
        else 0L
        completion.success(success)
    }

    private fun key(create: Boolean): SecretKey {
        check(Build.VERSION.SDK_INT >= Build.VERSION_CODES.R)
        val keyguard = requireNotNull(getSystemService(KeyguardManager::class.java))
        check(SystemClock.elapsedRealtime() < authenticatedUntil &&
            keyguard.isDeviceSecure && !keyguard.isDeviceLocked)
        val existing = keystore.getKey(secretAlias, null) as? SecretKey
        if (existing != null) return existing
        check(create)
        return KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore").run {
            init(KeyGenParameterSpec.Builder(secretAlias,
                KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
                .setKeySize(256)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setUserAuthenticationRequired(true)
                .setUserAuthenticationParameters(authenticationSeconds, KeyProperties.AUTH_DEVICE_CREDENTIAL)
                .build())
            generateKey()
        }
    }

    private fun purpose(call: MethodCall): ByteArray {
        val value = requireNotNull(call.argument<String>("purpose"))
        require(value.length in 64..128)
        return value.toByteArray(Charsets.UTF_8)
    }

    private fun seal(call: MethodCall): ByteArray {
        val clear = requireNotNull(call.argument<String>("clear")).toByteArray(Charsets.UTF_8)
        require(clear.size <= payloadLimit)
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.ENCRYPT_MODE, key(create = true))
        cipher.updateAAD(purpose(call))
        check(cipher.iv.size == 12)
        return cipher.iv + cipher.doFinal(clear)
    }

    private fun unseal(call: MethodCall): String {
        val sealed = requireNotNull(call.argument<ByteArray>("sealed"))
        require(sealed.size in 28..payloadLimit + 28)
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.DECRYPT_MODE, key(create = false), GCMParameterSpec(128, sealed, 0, 12))
        cipher.updateAAD(purpose(call))
        return cipher.doFinal(sealed, 12, sealed.size - 12).toString(Charsets.UTF_8)
    }
}
