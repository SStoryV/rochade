package main

import (
	"syscall"
	"unsafe"
)

// alert zeigt eine Meldung an, weil das Programm unter Windows kein Konsolenfenster hat.
func alert(msg string) {
	text, _ := syscall.UTF16PtrFromString(msg)
	title, _ := syscall.UTF16PtrFromString("Rochade")
	_, _, _ = syscall.NewLazyDLL("user32.dll").NewProc("MessageBoxW").Call(0, uintptr(unsafe.Pointer(text)), uintptr(unsafe.Pointer(title)), 0x10)
}
