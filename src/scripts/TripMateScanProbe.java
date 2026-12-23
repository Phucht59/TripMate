// Test-only, on the pinned Firestore emulator running against synthetic data.
// The inserted call receives a constant, never a document, key or method argument.
import java.io.IOException;
import java.io.OutputStream;
import java.lang.instrument.ClassFileTransformer;
import java.lang.instrument.Instrumentation;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;
import java.security.ProtectionDomain;
import java.util.Map;
import jdk.internal.org.objectweb.asm.*;

public final class TripMateScanProbe implements ClassFileTransformer {
    private static final String ROOT = "com/google/cloud/datastore/emulator/impl/";
    private static final String QUERY = ROOT + "queries/FirestoreEmulatorQueryExecutor";
    private static final String RULES = ROOT + "storage/FirestoreEmulatorReadHandler";
    private static final Map<String,Integer> QUERY_EVENTS = Map.of(
        "performScans", 1,
        "lambda$performScans$0", 2,
        "lambda$performScans$1", 3,
        "materializeIndexTable", 4,
        "lambda$materializeIndexTable$0", 5);
    private static final Map<String,Integer> RULE_EVENTS = Map.of(
        "batchRead", 6,
        "lambda$batchRead$0", 7);
    private static OutputStream out;
    private Path emulator;

    public static void premain(String file, Instrumentation jvm) throws IOException {
        String command = System.getProperty("sun.java.command", "");
        String path = System.getenv("TRIPMATE_SCAN_EMULATOR");
        if (path == null || !command.startsWith(path + " ")) return;
        if (!"canonical-ephemeral".equals(System.getenv("TRIPMATE_RUN_KIND"))
                || !command.contains("--project_id demo-tripmate-foundation")
                || !command.contains("--host 127.0.0.1") || !command.contains("--port 19830")) return;
        TripMateScanProbe probe = new TripMateScanProbe();
        probe.emulator = Path.of(path).toRealPath();
        out = Files.newOutputStream(Path.of(file), StandardOpenOption.CREATE_NEW);
        count(0);
        jvm.addTransformer(probe);
    }

    public static synchronized void count(int event) {
        try {
            out.write(event);
        } catch (IOException error) {
            throw new IllegalStateException("Counter failed", error);
        }
    }

    @Override
    public byte[] transform(ClassLoader loader, String name, Class<?> existing, ProtectionDomain domain, byte[] bytes) {
        if (!QUERY.equals(name) && !RULES.equals(name)) return null;
        try {
            if (!emulator.equals(Path.of(domain.getCodeSource().getLocation().toURI()).toRealPath())) return null;
            Map<String,Integer> events = QUERY.equals(name) ? QUERY_EVENTS : RULE_EVENTS;
            ClassReader source = new ClassReader(bytes);
            ClassWriter dest = new ClassWriter(source, ClassWriter.COMPUTE_MAXS);
            var found = new java.util.HashSet<String>();
            source.accept(new ClassVisitor(Opcodes.ASM8, dest) {
                @Override public MethodVisitor visitMethod(int access, String method, String descriptor,
                                                           String signature, String[] exceptions) {
                    MethodVisitor mv = super.visitMethod(access, method, descriptor, signature, exceptions);
                    Integer id = events.get(method);
                    if (id == null) return mv;
                    if (!found.add(method)) throw new IllegalStateException("Ambiguous method");
                    return new MethodVisitor(Opcodes.ASM8, mv) {
                        @Override public void visitCode() {
                            super.visitCode();
                            super.visitIntInsn(Opcodes.BIPUSH, id);
                            super.visitMethodInsn(Opcodes.INVOKESTATIC, "TripMateScanProbe", "count", "(I)V", false);
                        }
                    };
                }
            }, 0);
            if (!found.equals(events.keySet())) throw new IllegalStateException("Unexpected emulator methods");
            return dest.toByteArray();
        } catch (Exception failure) {
            count(127);
            return null;
        }
    }
}
