/*
  Clinostat controller
  Science fair project: How does microgravity affect plant growth?

  A potentiometer (knob) on A0 sets the speed of a continuous-rotation
  servo on pin 8. The servo slowly turns a petri dish so gravity's pull
  keeps changing direction and averages out: simulated microgravity.

  It also prints the readings over USB (9600 baud) so the project website
  can show the real clinostat live ("Connect my real clinostat" button).

  Wiring
    Potentiometer: outer pins -> 5V and GND, middle pin -> A0
    Servo:         orange (signal) -> pin 8, red -> 5V, brown/black -> GND
*/
#include <Servo.h>

const int POT_PIN   = A0;
const int SERVO_PIN = 8;

const int STOP_US = 1500;        // pulse width where the servo stands still (adjust if it creeps)
const int MAX_US  = 1600;        // pulse width with the knob turned all the way: keeps it slow
const float RPM_AT_MAX = 30.0;   // measure with the website's tap timer and update this

Servo clinoServo;
unsigned long lastReport = 0;

void setup() {
  clinoServo.attach(SERVO_PIN);
  Serial.begin(9600);
}

void loop() {
  int pot = analogRead(POT_PIN);                    // 0 ... 1023
  int pulse = map(pot, 0, 1023, STOP_US, MAX_US);   // knob position -> motor speed
  clinoServo.writeMicroseconds(pulse);

  if (millis() - lastReport >= 250) {               // 4 readings per second
    lastReport = millis();
    float rpm = (pulse - STOP_US) * RPM_AT_MAX / (MAX_US - STOP_US);
    Serial.print("pot=");  Serial.print(pot);
    Serial.print(" us=");  Serial.print(pulse);
    Serial.print(" rpm="); Serial.println(rpm, 1);
  }
  delay(20);                                        // about 50 updates per second
}
