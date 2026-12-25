#!/usr/bin/env ts-node

/**
 * Example usage of the CinematicFrameGenerator library
 *
 * This script demonstrates how to use the generateCinematicFrames function
 * to create a series of cinematic frames using the FLUX Kontext API.
 */

import { generateCinematicFrames, STYLE_PRESETS } from '../src/index'

async function testLibrary() {
  console.log('🎬 Testing CinematicFrameGenerator Library')
  console.log('==========================================\n')

  try {
    // Test basic functionality
    console.log('📋 Test 1: Basic Generation (2 frames, 1 variant each)')
    const basicResult = await generateCinematicFrames(
      {
        referenceImagePath: './assets/bible_vibecoder/vertical_02_portrait.jpg',
        basePrompt: 'Professional cinematic portrait, dramatic lighting',
        frameCount: 2,
        variantsPerFrame: 1,
        outputDirectory: './output/test-basic',
      },
      {
        onFrameStart: (frame, total) =>
          console.log(`  🎯 Starting frame ${frame}/${total}`),
        onVariantComplete: (frame, variant, result) => {
          if (result.success) {
            console.log(
              `  ✅ Frame ${frame}, Variant ${variant}: ${result.filename}`
            )
          } else {
            console.log(
              `  ❌ Frame ${frame}, Variant ${variant}: ${result.error}`
            )
          }
        },
        onFrameComplete: (frame, result) => {
          console.log(
            `  📊 Frame ${frame}: ${result.successfulVariants}/${result.variants.length} variants successful`
          )
        },
      }
    )

    console.log(`\n📈 Basic Test Results:`)
    console.log(`  Success: ${basicResult.success}`)
    console.log(
      `  Frames: ${basicResult.successfulFrames}/${basicResult.totalFrames}`
    )
    console.log(
      `  Variants: ${basicResult.successfulVariants}/${basicResult.totalVariants}`
    )
    console.log(
      `  Execution time: ${Math.round(basicResult.executionTime / 1000)}s`
    )
    console.log(`  Output: ${basicResult.outputPath}`)
    if (basicResult.galleryPath) {
      console.log(`  Gallery: ${basicResult.galleryPath}`)
    }

    // Test with multiple variants
    console.log('\n📋 Test 2: Multiple Variants (3 frames, 2 variants each)')
    const multiVariantResult = await generateCinematicFrames(
      {
        referenceImagePath: './assets/bible_vibecoder/vertical_02_portrait.jpg',
        basePrompt:
          'Cyberpunk portrait with neon lighting, futuristic atmosphere',
        frameCount: 3,
        variantsPerFrame: 2,
        outputDirectory: './output/test-multi-variant',
        width: 1920,
        height: 1080,
      },
      {
        onFrameStart: (frame, total) =>
          console.log(`  🎯 Starting frame ${frame}/${total}`),
        onFrameComplete: (frame, result) => {
          console.log(
            `  📊 Frame ${frame}: ${result.successfulVariants}/${result.variants.length} variants successful`
          )
        },
      }
    )

    console.log(`\n📈 Multi-Variant Test Results:`)
    console.log(`  Success: ${multiVariantResult.success}`)
    console.log(
      `  Frames: ${multiVariantResult.successfulFrames}/${multiVariantResult.totalFrames}`
    )
    console.log(
      `  Variants: ${multiVariantResult.successfulVariants}/${multiVariantResult.totalVariants}`
    )
    console.log(
      `  Success rate: ${Math.round((multiVariantResult.successfulVariants / multiVariantResult.totalVariants) * 100)}%`
    )

    // Test with style preset
    console.log('\n📋 Test 3: Using Style Preset (Classical style)')
    const classicalStyle = STYLE_PRESETS.CLASSICAL
    const presetResult = await generateCinematicFrames({
      referenceImagePath: './assets/bible_vibecoder/vertical_02_portrait.jpg',
      basePrompt: classicalStyle.basePrompt,
      frameCount: 2,
      variantsPerFrame: 1,
      outputDirectory: './output/test-classical',
      ...classicalStyle.technicalParams,
    })

    console.log(`\n📈 Style Preset Test Results:`)
    console.log(`  Style: ${classicalStyle.name}`)
    console.log(`  Success: ${presetResult.success}`)
    console.log(
      `  Frames: ${presetResult.successfulFrames}/${presetResult.totalFrames}`
    )

    // Test error handling
    console.log('\n📋 Test 4: Error Handling (invalid reference image)')
    const errorResult = await generateCinematicFrames({
      referenceImagePath: './non-existent-image.jpg',
      basePrompt: 'Test prompt',
      frameCount: 1,
      variantsPerFrame: 1,
    })

    console.log(`\n📈 Error Handling Test Results:`)
    console.log(`  Success: ${errorResult.success}`)
    console.log(`  Expected failure: ${!errorResult.success ? '✅' : '❌'}`)

    console.log('\n🎉 All tests completed!')
    console.log('\n📊 Summary:')
    console.log(`  Basic test: ${basicResult.success ? '✅' : '❌'}`)
    console.log(
      `  Multi-variant test: ${multiVariantResult.success ? '✅' : '❌'}`
    )
    console.log(`  Style preset test: ${presetResult.success ? '✅' : '❌'}`)
    console.log(`  Error handling test: ${!errorResult.success ? '✅' : '❌'}`)
  } catch (error) {
    console.error('❌ Test failed with error:', error)
    process.exit(1)
  }
}

// Run the test if this file is executed directly
if (require.main === module) {
  testLibrary().catch(console.error)
}

export { testLibrary }
