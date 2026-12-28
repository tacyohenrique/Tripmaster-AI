CREATE TYPE "public"."session_status" AS ENUM('pending', 'processing', 'completed', 'error');--> statement-breakpoint
CREATE TYPE "public"."user_role" AS ENUM('user', 'admin');--> statement-breakpoint
CREATE TABLE "sessions" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"userId" integer NOT NULL,
	"inputText" text NOT NULL,
	"status" "session_status" DEFAULT 'pending' NOT NULL,
	"currentAgent" varchar(64),
	"context" jsonb,
	"result" text,
	"errorMessage" text,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"updatedAt" timestamp with time zone DEFAULT now() NOT NULL,
	"completedAt" timestamp with time zone
);
--> statement-breakpoint
-- Preserva a comparação de identificadores sem distinguir caixa ou acentos.
CREATE COLLATION "public"."tripmaster_login" (provider = icu, locale = 'und-u-ks-level1', deterministic = false);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" serial PRIMARY KEY NOT NULL,
	"openId" varchar(64),
	"username" varchar(64) COLLATE "public"."tripmaster_login",
	"password" varchar(255),
	"sessionVersion" integer DEFAULT 1 NOT NULL,
	"resetToken" varchar(255),
	"resetTokenExpiry" timestamp with time zone,
	"name" text,
	"email" varchar(320) COLLATE "public"."tripmaster_login",
	"loginMethod" varchar(64),
	"role" "user_role" DEFAULT 'user' NOT NULL,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"updatedAt" timestamp with time zone DEFAULT now() NOT NULL,
	"lastSignedIn" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_openId_unique" UNIQUE("openId"),
	CONSTRAINT "users_username_unique" UNIQUE("username"),
	CONSTRAINT "users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_userId_users_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "sessions_user_created_idx" ON "sessions" USING btree ("userId","createdAt");
