from ultralytics import YOLO

# Load the nano model
model = YOLO('yolov8n.pt')

# Export to ONNX with opset 11 for max compatibility
# Opset 11 supports older ORT versions like 1.14.0 which don't have the WASM abort bugs
print("Exporting YOLOv8n to ONNX with opset 11...")
model.export(format='onnx', opset=11, imgsz=640, simplify=True)
print("Done!")
